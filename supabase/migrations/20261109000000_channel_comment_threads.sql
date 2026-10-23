alter table public.channel_post_comments add column if not exists parent_comment_id uuid references public.channel_post_comments(id) on delete cascade;
alter table public.channel_post_comments add column if not exists pinned boolean not null default false;
alter table public.channel_post_comments add column if not exists pinned_at timestamptz;
create index if not exists channel_comment_parent_idx on public.channel_post_comments(parent_comment_id);
grant insert(parent_comment_id) on public.channel_post_comments to authenticated;
drop policy "Edit own channel comment" on public.channel_post_comments;
create policy "Edit own channel comment" on public.channel_post_comments for update to authenticated using(user_id=auth.uid() and exists(select 1 from public.channel_posts p join public.channels ch on ch.id=p.channel_id where p.id=post_id and is_channel_member(p.channel_id) and p.comments_enabled and ch.comments_enabled)) with check(user_id=auth.uid());
create or replace function public.validate_channel_comment_parent() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare parent_time timestamptz;
begin
 new.created_at:=clock_timestamp();
 if new.parent_comment_id is not null and not exists(select 1 from channel_post_comments c where c.id=new.parent_comment_id and c.post_id=new.post_id and c.parent_comment_id is null) then raise exception 'Invalid comment parent';end if;
 if new.parent_comment_id is not null then select created_at into parent_time from channel_post_comments where id=new.parent_comment_id;new.created_at:=greatest(new.created_at,parent_time+interval '1 microsecond');end if;
 return new;
end $$;
create trigger channel_comment_parent_guard before insert on public.channel_post_comments for each row execute function public.validate_channel_comment_parent();
create table public.channel_comment_likes(comment_id uuid not null references public.channel_post_comments(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,created_at timestamptz not null default now(),primary key(comment_id,user_id));
alter table public.channel_comment_likes enable row level security;
create policy "Read visible channel comment likes" on public.channel_comment_likes for select to authenticated using(exists(select 1 from channel_post_comments c join channel_posts p on p.id=c.post_id where c.id=comment_id and can_read_channel(p.channel_id)));
grant select on public.channel_comment_likes to authenticated;
grant all on public.channel_comment_likes to service_role;

create or replace function public.channel_comment_action(target uuid,post text,action text,body text default null,parent uuid default null,desired boolean default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); p public.channel_posts; c public.channel_post_comments; allowed boolean; reactions boolean; result jsonb;
begin
 if actor is null then raise exception 'Authentication required';end if;
 select * into p from channel_posts where id=post for update;
 if not found or not coalesce(can_read_channel(p.channel_id),false) then raise exception 'Post unavailable';end if;
 select ch.comments_enabled and p.comments_enabled,ch.reactions_enabled into allowed,reactions from channels ch where ch.id=p.channel_id;
 select * into c from channel_post_comments where id=target and post_id=post for update;
 if action='add' then
  if c.id is not null then
   if c.user_id<>actor or c.text<>trim(body) or c.parent_comment_id is distinct from parent then raise exception 'Comment identifier changed';end if;
  else
   if not is_channel_member(p.channel_id) or not allowed then raise exception 'Comments unavailable';end if;
   insert into channel_post_comments(id,post_id,user_id,text,parent_comment_id) values(target,post,actor,trim(body),parent) returning * into c;
  end if;
 elsif action='delete' then
  if c.id is null then return jsonb_build_object('deleted',target);end if;
  if c.user_id<>actor and not can_manage_channel_posts(p.channel_id) then raise exception 'Comment ownership required';end if;
  delete from channel_post_comments where id=target;
  return jsonb_build_object('deleted',target);
 else
  if c.id is null then raise exception 'Comment unavailable';end if;
  if action='read' then null;
  elsif action='edit' then
   if c.user_id<>actor or not is_channel_member(p.channel_id) or not allowed then raise exception 'Comment edit unavailable';end if;
   update channel_post_comments set text=trim(body) where id=target returning * into c;
  elsif action='like' then
   if desired is null then raise exception 'Like state required';end if;
   if desired then
    if not is_channel_member(p.channel_id) or not allowed or not reactions then raise exception 'Reactions unavailable';end if;
    insert into channel_comment_likes(comment_id,user_id) values(target,actor) on conflict do nothing;
   else delete from channel_comment_likes where comment_id=target and user_id=actor;end if;
  elsif action='pin' then
   if not can_manage_channel_posts(p.channel_id) or desired is null then raise exception 'Comment moderation required';end if;
   update channel_post_comments set pinned=desired,pinned_at=case when desired then now() else null end where id=target returning * into c;
  else raise exception 'Unknown comment action';end if;
 end if;
 select to_jsonb(c)||jsonb_build_object('author_name',coalesce(pr.full_name,c.author_name),'avatar_url',pr.avatar_url,'author_handle',pr.handle,'likes',(select count(*) from channel_comment_likes l where l.comment_id=c.id),'liked',exists(select 1 from channel_comment_likes l where l.comment_id=c.id and l.user_id=actor)) into result from profiles pr where pr.id=c.user_id;
 return coalesce(result,to_jsonb(c));
end $$;

create or replace function public.get_channel_comment_page(target text,after_time timestamptz default null,after_id uuid default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb; channel text;
begin
 select channel_id into channel from channel_posts where id=target;
 if auth.uid() is null or channel is null or not coalesce(can_read_channel(channel),false) then raise exception 'Post unavailable';end if;
 -- Chronological pages always load a parent before its replies. No orphaned replies.
 with page as(select c.* from channel_post_comments c where c.post_id=target and (after_time is null or (c.created_at,c.id)>(after_time,after_id)) order by c.created_at,c.id limit 31),
 visible as(select * from page order by created_at,id limit 30)
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(v)||jsonb_build_object('author_name',coalesce(pr.full_name,v.author_name),'avatar_url',pr.avatar_url,'author_handle',pr.handle,'likes',(select count(*) from channel_comment_likes l where l.comment_id=v.id),'liked',exists(select 1 from channel_comment_likes l where l.comment_id=v.id and l.user_id=auth.uid())) order by v.created_at,v.id) from visible v left join profiles pr on pr.id=v.user_id),'[]'::jsonb),'next',case when (select count(*) from page)>30 then (select jsonb_build_object('time',created_at,'id',id) from visible order by created_at desc,id desc limit 1) else null end) into result;
 return result;
end $$;
revoke all on function public.channel_comment_action(uuid,text,text,text,uuid,boolean),public.get_channel_comment_page(text,timestamptz,uuid) from public;
grant execute on function public.channel_comment_action(uuid,text,text,text,uuid,boolean),public.get_channel_comment_page(text,timestamptz,uuid) to authenticated;
do $$ begin if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='channel_comment_likes') then alter publication supabase_realtime add table public.channel_comment_likes;end if;end $$;

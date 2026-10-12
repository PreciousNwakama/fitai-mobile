begin;
alter table public.channel_members add column if not exists role text not null default 'member' check(role in ('member','moderator'));
drop policy "Join open channel" on public.channel_members;
create policy "Join open channel" on public.channel_members for insert to authenticated with check(user_id=auth.uid() and role='member' and exists(select 1 from channels c where c.id=channel_id and (c.owner_id=auth.uid() or (c.visibility='open' and not c.requires_approval))));
create or replace function public.is_channel_member(target text) returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and exists(select 1 from channels c where c.id=target and (c.owner_id=auth.uid() or exists(select 1 from channel_members m where m.channel_id=c.id and m.user_id=auth.uid())));
$$;
create or replace function public.can_manage_channel_posts(target text) returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and exists(select 1 from channels c where c.id=target and (c.owner_id=auth.uid() or exists(select 1 from channel_members m where m.channel_id=c.id and m.user_id=auth.uid() and m.role='moderator')));
$$;
revoke all on function public.is_channel_member(text),public.can_manage_channel_posts(text) from public;
grant execute on function public.is_channel_member(text),public.can_manage_channel_posts(text) to authenticated;
drop policy "Owner updates channel posts" on public.channel_posts;
drop policy "Owner deletes channel posts" on public.channel_posts;
create policy "Managers update channel posts" on public.channel_posts for update to authenticated using(can_manage_channel_posts(channel_id)) with check(can_manage_channel_posts(channel_id));
create policy "Managers delete channel posts" on public.channel_posts for delete to authenticated using(can_manage_channel_posts(channel_id));
revoke update on public.channel_posts from authenticated;
grant update(content,pinned,comments_enabled,media_urls) on public.channel_posts to authenticated;

create table public.channel_post_likes(post_id text not null references channel_posts(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,created_at timestamptz not null default now(),primary key(post_id,user_id));
create table public.channel_post_comments(id uuid primary key default gen_random_uuid(),post_id text not null references channel_posts(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,author_name text not null default '',text text not null check(length(trim(text)) between 1 and 4000),created_at timestamptz not null default now());
create table public.channel_post_reports(id uuid primary key default gen_random_uuid(),post_id text references channel_posts(id) on delete set null,reporter_id uuid not null references auth.users(id) on delete cascade,reason text not null check(reason in ('spam','harassment','unsafe','other')),status text not null default 'pending' check(status in ('pending','reviewing','resolved','dismissed')),created_at timestamptz not null default now(),unique(reporter_id,post_id));
create index channel_comments_page_idx on public.channel_post_comments(post_id,created_at,id);
alter table public.channel_post_likes enable row level security;
alter table public.channel_post_comments enable row level security;
alter table public.channel_post_reports enable row level security;
create policy "Read channel reactions" on channel_post_likes for select to authenticated using(exists(select 1 from channel_posts p where p.id=post_id and can_read_channel(p.channel_id)));
create policy "React as channel member" on channel_post_likes for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from channel_posts p join channels c on c.id=p.channel_id where p.id=post_id and is_channel_member(c.id) and c.reactions_enabled));
create policy "Remove own channel reaction" on channel_post_likes for delete to authenticated using(user_id=auth.uid());
create policy "Read channel comments" on channel_post_comments for select to authenticated using(exists(select 1 from channel_posts p where p.id=post_id and can_read_channel(p.channel_id)));
create policy "Comment as channel member" on channel_post_comments for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from channel_posts p join channels c on c.id=p.channel_id where p.id=post_id and is_channel_member(c.id) and c.comments_enabled and p.comments_enabled));
create policy "Edit own channel comment" on channel_post_comments for update to authenticated using(user_id=auth.uid() and exists(select 1 from channel_posts p where p.id=post_id and is_channel_member(p.channel_id))) with check(user_id=auth.uid());
create policy "Delete channel comment" on channel_post_comments for delete to authenticated using(exists(select 1 from channel_posts p where p.id=post_id and can_read_channel(p.channel_id) and (user_id=auth.uid() or can_manage_channel_posts(p.channel_id))));
create policy "Read own channel reports" on channel_post_reports for select to authenticated using(reporter_id=auth.uid());
create policy "Report accessible channel posts" on channel_post_reports for insert to authenticated with check(reporter_id=auth.uid() and status='pending' and exists(select 1 from channel_posts p where p.id=post_id and can_read_channel(p.channel_id)));
grant select,insert,delete on channel_post_likes to authenticated;
grant select,delete on channel_post_comments to authenticated;
grant insert(id,post_id,user_id,text),update(text) on channel_post_comments to authenticated;
grant select,insert on channel_post_reports to authenticated;
grant all on channel_post_likes,channel_post_comments,channel_post_reports to service_role;
create or replace function public.channel_comment_identity() returns trigger language plpgsql security definer set search_path=public as $$
begin select full_name into new.author_name from profiles where id=new.user_id;new.author_name:=coalesce(new.author_name,'');return new;end $$;
create trigger channel_comment_identity before insert on channel_post_comments for each row execute function public.channel_comment_identity();
create or replace function public.channel_engagement_counts() returns trigger language plpgsql security definer set search_path=public as $$
declare target text:=coalesce(new.post_id,old.post_id);
begin
 -- Lock the parent before recounting so simultaneous writers cannot lose counts.
 perform 1 from channel_posts where id=target for update;
 update channel_posts set likes_count=(select count(*) from channel_post_likes where post_id=target),comments_count=(select count(*) from channel_post_comments where post_id=target) where id=target;
 return null;
end $$;
create trigger channel_likes_counts after insert or delete on channel_post_likes for each row execute function public.channel_engagement_counts();
create trigger channel_comments_counts after insert or delete on channel_post_comments for each row execute function public.channel_engagement_counts();
alter table public.user_saves drop constraint user_saves_content_type_check;
alter table public.user_saves add constraint user_saves_content_type_check check(content_type in ('post','quote','channel_post'));
create policy "Authorize channel bookmarks" on user_saves as restrictive for insert to authenticated with check(content_type<>'channel_post' or exists(select 1 from channel_posts p where p.id=content_id and is_channel_member(p.channel_id) and can_read_channel(p.channel_id)));

create or replace function public.get_channel_post_state(target text) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('liked',exists(select 1 from channel_post_likes l where l.post_id=p.id and l.user_id=auth.uid()),'likes',(select count(*) from channel_post_likes l where l.post_id=p.id),'comments',(select count(*) from channel_post_comments x where x.post_id=p.id),'saved',exists(select 1 from user_saves s where s.user_id=auth.uid() and s.content_type='channel_post' and s.content_id=p.id),'canSave',is_channel_member(c.id),'canManage',can_manage_channel_posts(c.id),'canReact',is_channel_member(c.id) and c.reactions_enabled,'canComment',is_channel_member(c.id) and c.comments_enabled and p.comments_enabled)
 from channel_posts p join channels c on c.id=p.channel_id where p.id=target and auth.uid() is not null and can_read_channel(c.id);
$$;
revoke all on function public.get_channel_post_state(text) from public;
grant execute on function public.get_channel_post_state(text) to authenticated;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='channel_posts') then alter publication supabase_realtime add table public.channel_posts;end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='channel_post_comments') then alter publication supabase_realtime add table public.channel_post_comments;end if;
end $$;
commit;

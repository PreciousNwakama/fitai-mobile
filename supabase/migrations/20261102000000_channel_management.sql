begin;
drop policy "Owner publishes channel posts" on channel_posts;
create policy "Managers publish channel posts" on channel_posts for insert to authenticated with check(author_id=auth.uid() and can_manage_channel_posts(channel_id) and likes_count=0 and comments_count=0);
drop policy "Upload owned channel media" on storage.objects;
drop policy "Inspect own channel uploads" on storage.objects;
drop policy "Delete owned channel media" on storage.objects;
create policy "Upload manager channel media" on storage.objects for insert to authenticated with check(bucket_id='channel-media' and split_part(name,'/',1)=auth.uid()::text and can_manage_channel_posts(split_part(name,'/',2)));
create policy "Inspect manager channel uploads" on storage.objects for select to authenticated using(bucket_id='channel-media' and split_part(name,'/',1)=auth.uid()::text and can_manage_channel_posts(split_part(name,'/',2)));
create policy "Delete manager channel uploads" on storage.objects for delete to authenticated using(bucket_id='channel-media' and split_part(name,'/',1)=auth.uid()::text and can_manage_channel_posts(split_part(name,'/',2)));
drop policy "Read own or owned channel requests" on channel_join_requests;
create policy "Read own or managed channel requests" on channel_join_requests for select to authenticated using(user_id=auth.uid() or can_manage_channel_posts(channel_id));
create index if not exists channel_requests_pending_page on channel_join_requests(channel_id,status,created_at,id);
create or replace function public.channel_post_count() returns trigger language plpgsql security definer set search_path=public as $$
declare target text:=case when tg_op='DELETE' then old.channel_id else new.channel_id end;
begin
 perform 1 from channels where id=target for update;
 update channels c set post_count=(select count(*) from channel_posts p where p.channel_id=c.id) where c.id=target;
 return null;
end $$;
create trigger channel_post_count after insert or delete on channel_posts for each row execute function channel_post_count();
create trigger channel_role_refresh after update of role on channel_members for each row execute function channel_membership_count();
update channels c set member_count=1+(select count(*) from channel_members m where m.channel_id=c.id and m.user_id<>c.owner_id),post_count=(select count(*) from channel_posts p where p.channel_id=c.id);
create or replace function public.channel_dashboard(target text) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not can_manage_channel_posts(target) then raise exception 'Manager required' using errcode='42501';end if;
 return (select jsonb_build_object('channel',jsonb_build_object('id',c.id,'title',c.title,'handle',c.handle,'description',c.description,'category',c.category,'visibility',c.visibility,'requiresApproval',c.requires_approval,'commentsEnabled',c.comments_enabled,'reactionsEnabled',c.reactions_enabled),
 'isOwner',c.owner_id=auth.uid(),'members',1+(select count(*) from channel_members m where m.channel_id=c.id and m.user_id<>c.owner_id),
 'posts',(select count(*) from channel_posts where channel_id=c.id),'pending',(select count(*) from channel_join_requests where channel_id=c.id and status='pending'),
 'likes30',(select count(*) from channel_post_likes l join channel_posts p on p.id=l.post_id where p.channel_id=c.id and l.created_at>=now()-interval '30 days'),
 'comments30',(select count(*) from channel_post_comments x join channel_posts p on p.id=x.post_id where p.channel_id=c.id and x.created_at>=now()-interval '30 days')) from channels c where c.id=target);
end $$;
create or replace function public.update_channel_information(target text, changes jsonb) returns void language plpgsql security definer set search_path=public as $$
declare c channels;k text;v text;
begin
 select * into c from channels where id=target for update;
 if auth.uid() is null or c.owner_id is distinct from auth.uid() then raise exception 'Owner required' using errcode='42501';end if;
 if changes is null or jsonb_typeof(changes)<>'object' then raise exception 'Invalid information' using errcode='22023';end if;
 for k in select jsonb_object_keys(changes) loop
  if k not in ('title','handle','description','category','visibility','requiresApproval','commentsEnabled','reactionsEnabled') then raise exception 'Invalid setting' using errcode='22023';end if;
  if k in ('requiresApproval','commentsEnabled','reactionsEnabled') then
   if jsonb_typeof(changes->k)<>'boolean' then raise exception 'Invalid boolean' using errcode='22023';end if;
  elsif jsonb_typeof(changes->k)<>'string' then raise exception 'Invalid text' using errcode='22023';end if;
 end loop;
 if changes ? 'title' then c.title:=trim(changes->>'title');end if;
 if changes ? 'description' then c.description:=trim(changes->>'description');end if;
 if changes ? 'category' then c.category:=trim(changes->>'category');end if;
 if changes ? 'handle' then
  v:=lower(trim(leading '@' from trim(changes->>'handle')));
  if v !~ '^[a-z0-9][a-z0-9._-]{0,63}$' then raise exception 'Invalid handle' using errcode='22023';end if;c.handle:='@'||v;
 end if;
 if length(c.title) not between 1 and 100 or length(c.description)>2000 or length(c.category) not between 1 and 80 then raise exception 'Invalid information' using errcode='22023';end if;
 if changes ? 'visibility' then c.visibility:=changes->>'visibility';end if;
 if c.visibility not in ('open','approval','private') then raise exception 'Invalid visibility' using errcode='22023';end if;
 if changes ? 'requiresApproval' then c.requires_approval:=(changes->>'requiresApproval')::boolean;end if;
 if c.visibility='approval' then c.requires_approval:=true;end if;
 if changes ? 'commentsEnabled' then c.comments_enabled:=(changes->>'commentsEnabled')::boolean;end if;
 if changes ? 'reactionsEnabled' then c.reactions_enabled:=(changes->>'reactionsEnabled')::boolean;end if;
 update channels set title=c.title,handle=c.handle,description=c.description,category=c.category,visibility=c.visibility,requires_approval=c.requires_approval,comments_enabled=c.comments_enabled,reactions_enabled=c.reactions_enabled where id=target;
end $$;
create or replace function public.review_channel_request(target text, request_id uuid, approve boolean) returns text language plpgsql security definer set search_path=public as $$
declare r channel_join_requests;
begin
 perform 1 from channels where id=target for update;
 if not can_manage_channel_posts(target) then raise exception 'Manager required' using errcode='42501';end if;
 select * into r from channel_join_requests where id=request_id and channel_id=target for update;
 if r.id is null then raise exception 'Request unavailable' using errcode='22023';end if;
 if r.status<>'pending' then return r.status;end if;
 if approve then insert into channel_members(channel_id,user_id,role) values(target,r.user_id,'member') on conflict do nothing;end if;
 update channel_join_requests set status=case when approve then 'approved' else 'rejected' end where id=r.id;
 return case when approve then 'approved' else 'rejected' end;
end $$;
create or replace function public.set_channel_moderator(target text, member_id uuid, enabled boolean) returns void language plpgsql security definer set search_path=public as $$
declare c channels;
begin
 select * into c from channels where id=target for update;
 if auth.uid() is null or c.owner_id is distinct from auth.uid() then raise exception 'Owner required' using errcode='42501';end if;
 if member_id=c.owner_id then raise exception 'Owner role cannot change' using errcode='22023';end if;
 perform 1 from channel_members where channel_id=target and user_id=member_id for update;
 if not found then raise exception 'Member unavailable' using errcode='22023';end if;
 update channel_members set role=case when enabled then 'moderator' else 'member' end where channel_id=target and user_id=member_id;
end $$;
create or replace function public.channel_member_page(target text, search text default '', after_rank int default null, after_name text default null, after_id uuid default null) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not can_manage_channel_posts(target) then raise exception 'Manager required' using errcode='42501';end if;
 if length(search)>100 then raise exception 'Invalid search' using errcode='22023';end if;
 return (with members as (select c.owner_id as user_id,'owner'::text as role from channels c where c.id=target union all select m.user_id,m.role from channel_members m join channels c on c.id=m.channel_id where m.channel_id=target and m.user_id<>c.owner_id),
 entries as (select m.user_id as "userId",coalesce(p.full_name,'') as name,coalesce(p.handle,'') as handle,p.avatar_url as avatar,m.role,case m.role when 'owner' then 0 when 'moderator' then 1 else 2 end as rank,lower(coalesce(p.full_name,'')) as "sortName" from members m join profiles p on p.id=m.user_id where position(lower(trim(search)) in lower(coalesce(p.full_name,'')||' '||coalesce(p.handle,'')))>0),
 page as(select * from entries where after_rank is null or (rank,"sortName","userId")>(after_rank,after_name,after_id) order by rank,"sortName","userId" limit 31)
 select coalesce(jsonb_agg(to_jsonb(page) order by rank,"sortName","userId"),'[]'::jsonb) from page);
end $$;
create or replace function public.channel_request_page(target text, after_time timestamptz default null, after_id uuid default null) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not can_manage_channel_posts(target) then raise exception 'Manager required' using errcode='42501';end if;
 return (select coalesce(jsonb_agg(to_jsonb(page) order by created_at,id),'[]'::jsonb) from (select r.id,r.user_id as "userId",coalesce(p.full_name,'') as name,p.avatar_url as avatar,r.reason,r.created_at from channel_join_requests r join profiles p on p.id=r.user_id where r.channel_id=target and r.status='pending' and (after_time is null or (r.created_at,r.id)>(after_time,after_id)) order by r.created_at,r.id limit 31) page);
end $$;
revoke all on function channel_dashboard(text),update_channel_information(text,jsonb),review_channel_request(text,uuid,boolean),set_channel_moderator(text,uuid,boolean),channel_member_page(text,text,int,text,uuid),channel_request_page(text,timestamptz,uuid) from public;
grant execute on function channel_dashboard(text),update_channel_information(text,jsonb),review_channel_request(text,uuid,boolean),set_channel_moderator(text,uuid,boolean),channel_member_page(text,text,int,text,uuid),channel_request_page(text,timestamptz,uuid) to authenticated;
do $$declare t text;begin foreach t in array array['channels','channel_members','channel_join_requests'] loop if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then execute format('alter publication supabase_realtime add table public.%I',t);end if;end loop;end $$;
notify pgrst,'reload schema';
commit;

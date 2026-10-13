begin;
create index if not exists channel_directory_order on channels(created_at desc,id desc);
create or replace function public.channel_directory(mode text default 'mine',search text default '',category_filter text default '',before_time timestamptz default null,before_id text default null) returns jsonb language plpgsql stable security invoker set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Session required' using errcode='42501';end if;
 if mode not in ('mine','discover') or length(search)>100 or length(category_filter)>80 then raise exception 'Invalid filters' using errcode='22023';end if;
 return (with accessible as(select c.* from channels c where (mode='mine' and is_channel_member(c.id)) or (mode='discover' and c.visibility<>'private')),
 page as(select c.id,c.title,c.handle,c.description,c.category,c.avatar_image as avatar,c.visibility,c.requires_approval as "requiresApproval",c.created_at,
 c.member_count as members,
 case when c.owner_id=auth.uid() then 'owner' when exists(select 1 from channel_members m where m.channel_id=c.id and m.user_id=auth.uid() and m.role='moderator') then 'moderator' when is_channel_member(c.id) then 'joined' when exists(select 1 from channel_join_requests r where r.channel_id=c.id and r.user_id=auth.uid() and r.status='pending') then 'pending' else 'available' end as status
 from accessible c where position(lower(trim(search)) in lower(coalesce(c.title,'')||' '||coalesce(c.handle,'')||' '||coalesce(c.description,'')))>0 and (category_filter='' or c.category=category_filter)
 and (before_time is null or (c.created_at,c.id)<(before_time,before_id)) order by c.created_at desc,c.id desc limit 31)
 select jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,id desc)from page),'[]'::jsonb),'categories',coalesce((select jsonb_agg(category order by category)from(select distinct category from accessible)x),'[]'::jsonb)));
end $$;
revoke all on function channel_directory(text,text,text,timestamptz,text) from public;
grant execute on function channel_directory(text,text,text,timestamptz,text) to authenticated;
alter table notifications drop constraint notifications_type_check;
alter table notifications add constraint notifications_type_check check(type in ('like','comment','follow','friend_request','friend_accepted','repost','story','message','live_stream','group_invite','group_notice','group_join_request','group_join_result','channel_post','channel_request','channel_result'));
create or replace function public.channel_notification_events() returns trigger language plpgsql security definer set search_path=public as $$
declare c channels;recipient uuid;actor uuid;event_type text;meta jsonb;
begin
 select * into c from channels where id=new.channel_id;
 if tg_table_name='channel_posts' then
  actor:=new.author_id;event_type:='channel_post';meta:=jsonb_build_object('postId',new.id);
 elsif new.status='pending' and (tg_op='INSERT' or old.status is distinct from new.status) then
  actor:=new.user_id;event_type:='channel_request';meta:=jsonb_build_object('requestId',new.id);
 elsif tg_op='UPDATE' and old.status='pending' and new.status in ('approved','rejected') then
  insert into notifications(user_id,actor_id,type,entity_id,title,message,metadata) values(new.user_id,auth.uid(),'channel_result',c.id,'Channel request update',c.title,jsonb_build_object('channelId',c.id,'channelTitle',c.title,'requestId',new.id,'status',new.status));return null;
 else return null;end if;
 for recipient in select c.owner_id union select m.user_id from channel_members m where m.channel_id=c.id and (event_type='channel_post' or m.role='moderator') loop
  if recipient<>actor then insert into notifications(user_id,actor_id,type,entity_id,title,message,metadata) values(recipient,actor,event_type,c.id,'Channel update',c.title,meta||jsonb_build_object('channelId',c.id,'channelTitle',c.title));end if;
 end loop;return null;
end $$;
create trigger channel_post_notifications after insert on channel_posts for each row execute function channel_notification_events();
create trigger channel_request_notifications after insert or update of status on channel_join_requests for each row execute function channel_notification_events();
create or replace function public.chat_notification_push_allowed(target uuid) returns boolean language plpgsql stable security definer set search_path=public as $$
declare n notifications;channel text;
begin
 select * into n from notifications where id=target and (user_id=auth.uid() or auth.role()='service_role');if not found then return false;end if;
 if n.type in ('channel_post','channel_request','channel_result') then
  if exists(select 1 from notification_preferences where user_id=n.user_id and not community_notifications_enabled)then return false;end if;
 elsif not chat_notification_push_allowed_before_channels(target) then return false;end if;
 channel:=n.metadata->>'channelId';if channel is null and n.type like 'channel_%' then channel:=n.entity_id;end if;if channel is null then return true;end if;
 if not exists(select 1 from channels where id=channel) then return false;end if;
 if n.type='channel_result' then
  if not exists(select 1 from channel_join_requests r where r.id::text=n.metadata->>'requestId' and r.channel_id=channel and r.user_id=n.user_id and r.status=n.metadata->>'status' and r.status<>'pending') then return false;end if;
  if n.metadata->>'status'='approved' and not exists(select 1 from channel_members where channel_id=channel and user_id=n.user_id) then return false;end if;
 else
  if not exists(select 1 from channels c where c.id=channel and (c.owner_id=n.user_id or exists(select 1 from channel_members m where m.channel_id=c.id and m.user_id=n.user_id)))then return false;end if;
 end if;
 if n.type='channel_post' and not exists(select 1 from channel_posts where id=n.metadata->>'postId' and channel_id=channel)then return false;end if;
 if n.type='channel_request' and (not exists(select 1 from channel_join_requests where id::text=n.metadata->>'requestId' and channel_id=channel and status='pending') or not exists(select 1 from channels c where c.id=channel and (c.owner_id=n.user_id or exists(select 1 from channel_members m where m.channel_id=channel and m.user_id=n.user_id and m.role='moderator'))))then return false;end if;
 return not exists(select 1 from channel_notification_preferences where channel_id=channel and user_id=n.user_id and muted);
end $$;
alter function resolve_group_notification(uuid) rename to resolve_group_notification_before_channels;
create function public.resolve_group_notification(target uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare n notifications;c text;
begin
 select * into n from notifications where id=target and user_id=auth.uid();if not found then return null;end if;
 if n.type not in ('channel_post','channel_request','channel_result') then return resolve_group_notification_before_channels(target);end if;
 c:=n.metadata->>'channelId';
 if n.type='channel_request' and can_manage_channel_posts(c) and exists(select 1 from channel_join_requests where id::text=n.metadata->>'requestId' and channel_id=c and status='pending') then return jsonb_build_object('screen','ChannelRequests','channelId',c);end if;
 if n.type='channel_post' and is_channel_member(c) and can_read_channel(c) and exists(select 1 from channel_posts where id=n.metadata->>'postId' and channel_id=c)then return jsonb_build_object('screen','ChannelLink','channelId',c,'postId',n.metadata->>'postId');end if;
 if n.type='channel_result' and can_read_channel(c)then return jsonb_build_object('screen','ChannelLink','channelId',c);end if;
 return jsonb_build_object('screen','Notifications');
end $$;
revoke all on function channel_notification_events(),resolve_group_notification_before_channels(uuid),resolve_group_notification(uuid) from public,anon,authenticated;
grant execute on function resolve_group_notification(uuid) to authenticated;
notify pgrst,'reload schema';
commit;

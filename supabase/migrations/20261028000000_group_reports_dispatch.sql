begin;
alter table message_thread_reports add column notes text not null default '' check(length(notes)<=2000);
create index chat_reports_moderation_idx on message_thread_reports(status,created_at);
create table chat_moderation_reviewers(user_id uuid primary key references auth.users(id) on delete cascade);
alter table chat_moderation_reviewers enable row level security;
create function is_chat_moderator() returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from chat_moderation_reviewers where user_id=auth.uid());
$$;
revoke all on function is_chat_moderator() from public,anon,authenticated;grant execute on function is_chat_moderator() to authenticated;
create policy "Authorized reviewers read chat reports" on message_thread_reports for select to authenticated using(is_chat_moderator());
create function report_chat_group(target uuid,reason_code text,report_notes text default '',expected_user uuid default null) returns uuid language plpgsql security definer set search_path=public as $$
declare existing uuid;begin
 if expected_user is not null and expected_user is distinct from auth.uid() then raise exception 'Session changed' using errcode='42501';end if;
 perform 1 from message_threads where id=target for update;
 perform get_group_management(target);
 if reason_code not in ('spam','harassment','unsafe_content','other') or reason_code is null or length(coalesce(report_notes,''))>2000 then raise exception 'Invalid report' using errcode='22023';end if;
 insert into message_thread_reports(thread_id,reporter_id,reason,notes) values(target,auth.uid(),reason_code,coalesce(report_notes,''))
 on conflict(thread_id,reporter_id) do update set reason=excluded.reason,notes=excluded.notes,status='pending',created_at=clock_timestamp() where message_thread_reports.status in ('resolved','dismissed') returning id into existing;
 if existing is null then select id into existing from message_thread_reports where thread_id=target and reporter_id=auth.uid();end if;
 return existing;
end $$;
revoke all on function report_chat_group(uuid,text,text,uuid) from public,anon,authenticated;grant execute on function report_chat_group(uuid,text,text,uuid) to authenticated;
-- Remove the creator loophole for direct group report inserts. Group reports use the RPC.
drop policy "Users create own chat reports" on message_thread_reports;
create policy "Users create own private chat reports" on message_thread_reports for insert to authenticated with check(auth.uid()=reporter_id and exists(select 1 from message_threads t where t.id=thread_id and t.thread_type='private' and is_chat_member(t.id)));

alter table group_join_requests add column invitation_token uuid;
alter table notifications drop constraint notifications_type_check;
alter table notifications add constraint notifications_type_check check(type in ('like','comment','follow','friend_request','friend_accepted','repost','story','message','live_stream','group_invite','group_notice','group_join_request','group_join_result'));
create function create_group_event(recipient uuid,actor uuid,event_type text,target uuid,event_metadata jsonb default '{}') returns void language plpgsql security definer set search_path=public as $$
begin
 if recipient=actor then return;end if;
 insert into notifications(user_id,actor_id,type,entity_id,title,message,metadata) values(recipient,actor,event_type,target::text,'New message',coalesce((select full_name from profiles where id=actor),'Someone')||' sent you a message.',event_metadata||jsonb_build_object('groupTitle',(select title from message_threads where id=target)));
end $$;
revoke all on function create_group_event(uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;

create or replace function chat_notification_push_allowed(target uuid) returns boolean language plpgsql stable security definer set search_path=public as $$
declare n notifications;t message_threads;r group_join_requests;begin
 select * into n from notifications where id=target and (user_id=auth.uid() or auth.role()='service_role');if not found then return false;end if;
 if exists(select 1 from notification_preferences where user_id=n.user_id and not community_notifications_enabled) then return false;end if;
 select * into t from message_threads where id::text=n.entity_id and thread_type='group';
 if n.type='group_invite' then return exists(select 1 from group_invitations i where i.thread_id=t.id and i.token::text=n.metadata->>'groupToken' and i.expires_at>clock_timestamp() and t.disbanded_at is null);end if;
 if t.id is null then return n.type not in ('group_notice','group_join_request','group_join_result');end if;
 if t.disbanded_at is not null then return false;end if;
 if n.type='group_join_result' then
  select * into r from group_join_requests where id::text=n.metadata->>'requestId' and thread_id=t.id and user_id=n.user_id;
  return r.id is not null and r.status<>'pending' and (r.status='rejected' or exists(select 1 from message_thread_members where thread_id=t.id and user_id=n.user_id));
 end if;
 if not exists(select 1 from message_thread_members where thread_id=t.id and user_id=n.user_id) then return false;end if;
 if exists(select 1 from message_thread_user_state where thread_id=t.id and user_id=n.user_id and muted_until>now()) then return false;end if;
 if n.type='group_join_request' then return exists(select 1 from message_thread_members where thread_id=t.id and user_id=n.user_id and role in ('owner','admin')) and exists(select 1 from group_join_requests where id::text=n.metadata->>'requestId' and thread_id=t.id and status='pending');end if;
 if n.type='message' and n.metadata ? 'messageId' then return exists(select 1 from messages m join message_thread_members member on member.thread_id=m.thread_id and member.user_id=n.user_id where m.id::text=n.metadata->>'messageId' and m.thread_id=t.id and m.recalled_at is null and m.deleted_at is null and (member.history_visible_from is null or m.created_at>=member.history_visible_from));end if;
 return true;
end $$;

create or replace function resolve_group_notification(target uuid) returns jsonb language plpgsql stable security definer set search_path=public as $$
declare n notifications;t message_threads;code uuid;r group_join_requests;begin
 select * into n from notifications where id=target and user_id=auth.uid();if not found then return null;end if;
 if n.type='group_invite' then
  if n.metadata->>'groupToken' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then return jsonb_build_object('screen','GroupInvitation','token',n.metadata->>'groupToken');end if;
  return jsonb_build_object('screen','Notifications');
 end if;
 select * into t from message_threads where id::text=n.entity_id and disbanded_at is null;
 if t.id is null then return jsonb_build_object('screen','Notifications');end if;
 if n.type='group_join_result' then
  select * into r from group_join_requests where id::text=n.metadata->>'requestId' and thread_id=t.id and user_id=auth.uid();
  if not found then return jsonb_build_object('screen','Notifications');end if;
  if r.status='approved' and is_chat_member(t.id) then return jsonb_build_object('screen','ChatDetail','threadId',t.id);end if;
  select token into code from group_invitations where thread_id=t.id and token=r.invitation_token and expires_at>now();
  if code is not null then return jsonb_build_object('screen','GroupInvitation','token',code);end if;
 end if;
 if not is_chat_member(t.id) then return jsonb_build_object('screen','Notifications');end if;
 if n.type='group_join_request' and exists(select 1 from message_thread_members where thread_id=t.id and user_id=auth.uid() and role in ('owner','admin')) then return jsonb_build_object('screen','GroupManagement','threadId',t.id);end if;
 if n.type='group_notice' then return jsonb_build_object('screen','GroupInfo','threadId',t.id);end if;
 if n.type in ('message','group_join_result') then return jsonb_build_object('screen','ChatDetail','threadId',t.id,'focusMessageId',case when exists(select 1 from messages where id::text=n.metadata->>'messageId' and can_view_chat_message(thread_id,created_at,id) and recalled_at is null and deleted_at is null) then n.metadata->>'messageId' else null end);end if;
 return jsonb_build_object('screen','Notifications');
end $$;

revoke all on function resolve_group_notification(uuid) from public,anon,authenticated;grant execute on function resolve_group_notification(uuid) to authenticated;

alter table notification_delivery_queue add column lease_id uuid,add column lease_until timestamptz,add column next_attempt_at timestamptz not null default now();
create table notification_device_deliveries(
 queue_id uuid not null references notification_delivery_queue(id) on delete cascade,token text not null,
 status text not null default 'pending' check(status in ('pending','accepted','failed','rejected')),
 ticket_id text,accepted_at timestamptz,receipt_status text,receipt_checked_at timestamptz,last_error text,
 primary key(queue_id,token));
alter table notification_device_deliveries enable row level security;
create function claim_notification_jobs(recipient uuid default null) returns setof notification_delivery_queue language plpgsql security definer set search_path=public as $$
begin
 update notification_delivery_queue set status='failed',lease_id=null,lease_until=null where status='processing' and (lease_until is null or lease_until<now());
 -- Old alerts are retained in the inbox, without replaying a historical push backlog.
 update notification_delivery_queue q set status='sent',processed_at=now() from notifications n where n.id=q.notification_id and n.created_at<now()-interval '1 day' and q.status in ('pending','failed');
 return query with candidates as(select q.id from notification_delivery_queue q join notifications n on n.id=q.notification_id
 where q.status in ('pending','failed') and q.attempts<5 and q.next_attempt_at<=now() and (recipient is null or n.user_id=recipient)
 order by q.created_at limit 100 for update of q skip locked)
 update notification_delivery_queue q set status='processing',attempts=q.attempts+1,lease_id=gen_random_uuid(),lease_until=now()+interval '10 minutes'
 from candidates c where q.id=c.id returning q.*;
end $$;
revoke all on function claim_notification_jobs(uuid) from public,anon,authenticated;grant execute on function claim_notification_jobs(uuid) to service_role;
create function finish_notification_job(target uuid,lease uuid,completed boolean,error_code text default null) returns void language sql security definer set search_path=public as $$
 update notification_delivery_queue set status=case when completed then 'sent' else 'failed' end,processed_at=case when completed then now() else null end,
 last_error=error_code,next_attempt_at=now()+least(interval '1 hour',interval '1 minute'*power(2,attempts)),lease_id=null,lease_until=null
 where id=target and lease_id=lease and status='processing';
$$;
revoke all on function finish_notification_job(uuid,uuid,boolean,text) from public,anon,authenticated;grant execute on function finish_notification_job(uuid,uuid,boolean,text) to service_role;

create table notification_worker_capabilities(token_hash text primary key,expires_at timestamptz not null);
alter table notification_worker_capabilities enable row level security;
create or replace function verify_notification_worker(candidate text) returns boolean language plpgsql security definer set search_path=public as $$
declare used text;begin
 if candidate is null or candidate !~ '^[a-f0-9]{64}$' then return false;end if;
 delete from notification_worker_capabilities where token_hash=encode(extensions.digest(candidate,'sha256'),'hex') and expires_at>clock_timestamp() returning token_hash into used;
 return used is not null;
end $$;
create or replace function invoke_notification_worker() returns bigint language plpgsql security definer set search_path=public as $$
declare capability text:=encode(extensions.gen_random_bytes(32),'hex');begin
 delete from notification_worker_capabilities where expires_at<clock_timestamp();
 insert into notification_worker_capabilities(token_hash,expires_at) values(encode(extensions.digest(capability,'sha256'),'hex'),clock_timestamp()+interval '2 minutes');
 return net.http_post(url:='https://nmqodwrvmkplexkpxqrx.supabase.co/functions/v1/dispatch-notifications',headers:=jsonb_build_object('Content-Type','application/json','x-peefit-worker',capability),body:='{}',timeout_milliseconds:=120000);
end $$;
-- No long-lived credential is sent through the managed HTTP request queue.
delete from vault.secrets where name='peefit_notification_worker';
revoke all on function verify_notification_worker(text),invoke_notification_worker() from public,anon,authenticated;
grant execute on function verify_notification_worker(text) to service_role;
notify pgrst,'reload schema';

revoke all on function group_applicant_allowed(uuid,uuid) from public,anon,authenticated;
-- Scheduler enabled after the worker deployment and authorization fixtures pass.
create or replace function public.update_group_details(target uuid,new_title text default null,new_notice text default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare role text;recipient uuid;
begin
 perform 1 from message_threads where id=target for update;
 role:=get_group_management(target)->>'role';
 if role not in ('owner','admin') then raise exception 'Manager required' using errcode='42501'; end if;
 if new_title is not null and (length(trim(new_title)) not between 1 and 100 or new_title ~ '[[:cntrl:]]') then raise exception 'Invalid group name' using errcode='22023'; end if;
 if new_notice is not null and length(new_notice)>4000 then raise exception 'Invalid group notice' using errcode='22023'; end if;
 if new_notice is not null and new_notice is distinct from (select group_notice from message_threads where id=target) then
  for recipient in select user_id from message_thread_members where thread_id=target and user_id<>auth.uid() loop
   perform create_group_event(recipient,auth.uid(),'group_notice',target);
  end loop;
 end if;
 update message_threads set title=coalesce(trim(new_title),title),group_notice=coalesce(new_notice,group_notice) where id=target;
 return get_group_management(target);
end $$;
create or replace function public.manage_chat_group(target uuid,operation text,member_id uuid default null,enabled boolean default null,request_id uuid default null)
returns jsonb language plpgsql security definer set search_path=public as $$
declare role text;peer_role text;r group_join_requests;token uuid;
begin
 perform 1 from message_threads where id=target for update;
 role:=get_group_management(target)->>'role';
 if operation='leave' then
  if role='owner' then raise exception 'Transfer ownership or disband first' using errcode='42501'; end if;
  delete from message_thread_members where thread_id=target and user_id=auth.uid();
  return jsonb_build_object('left',true);
 end if;
 if operation='disband' then
  if role<>'owner' then raise exception 'Owner required' using errcode='42501'; end if;
  update message_threads set disbanded_at=clock_timestamp() where id=target;
  delete from message_thread_members where thread_id=target;
  update group_join_requests set status='rejected',resolved_at=now() where thread_id=target and status='pending';
  delete from group_invitations where thread_id=target;
  return jsonb_build_object('disbanded',true);
 end if;
 if role not in ('owner','admin') then raise exception 'Manager required' using errcode='42501'; end if;
 if operation='approval' then
  if enabled is null then raise exception 'Invalid setting' using errcode='22023'; end if;
  update message_threads set approval_required=enabled where id=target;
 elsif operation='reset_qr' then
  insert into group_invitations(thread_id) values(target) on conflict(thread_id) do update set token=gen_random_uuid(),created_at=now(),expires_at=now()+interval '7 days' returning group_invitations.token into token;
 elsif operation in ('approve','reject') then
  select * into r from group_join_requests where id=request_id and thread_id=target for update;
  if not found then raise exception 'Request unavailable' using errcode='22023'; end if;
  if r.status='pending' then
   if operation='approve' then
    if exists(select 1 from message_user_blocks where (blocker_id=auth.uid() and blocked_id=r.user_id) or (blocked_id=auth.uid() and blocker_id=r.user_id)) then raise exception 'Member unavailable' using errcode='42501'; end if;
    insert into message_thread_members(thread_id,user_id,role) values(target,r.user_id,'member') on conflict do nothing;
   end if;
   update group_join_requests set status=case when operation='approve' then 'approved' else 'rejected' end,resolved_at=now() where id=r.id;
   perform create_group_event(r.user_id,auth.uid(),'group_join_result',target,jsonb_build_object('requestId',r.id,'status',case when operation='approve' then 'approved' else 'rejected' end));
  end if;
 elsif operation in ('remove','admin','transfer') then
  select m.role into peer_role from message_thread_members m where m.thread_id=target and m.user_id=member_id;
  if peer_role is null or member_id=auth.uid() then raise exception 'Member unavailable' using errcode='22023'; end if;
  if operation='remove' then
   if peer_role='owner' or (role='admin' and peer_role<>'member') then raise exception 'Owner required' using errcode='42501'; end if;
   delete from message_thread_members where thread_id=target and user_id=member_id;
  else
   if role<>'owner' then raise exception 'Owner required' using errcode='42501'; end if;
   if operation='admin' then
    if enabled is null or peer_role='owner' then raise exception 'Invalid role' using errcode='22023'; end if;
    update message_thread_members set role=case when enabled then 'admin' else 'member' end where thread_id=target and user_id=member_id;
   else
    update message_thread_members set role='member' where thread_id=target and user_id=auth.uid();
    update message_thread_members set role='owner' where thread_id=target and user_id=member_id;
   end if;
  end if;
 else raise exception 'Invalid operation' using errcode='22023'; end if;
 return get_group_management(target);
end $$;
create or replace function public.join_group_invitation(invitation uuid,request_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare target uuid;t message_threads;r group_join_requests;actor uuid:=auth.uid();manager uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select thread_id into target from group_invitations where token=invitation;
 if target is null then raise exception 'Invitation expired or unavailable' using errcode='22023'; end if;
 select * into t from message_threads where id=target for update;
 if t.disbanded_at is not null or not exists(select 1 from group_invitations where thread_id=target and token=invitation and expires_at>clock_timestamp()) then raise exception 'Invitation expired or unavailable' using errcode='22023'; end if;
 if exists(select 1 from message_thread_members where thread_id=target and user_id=actor) then return jsonb_build_object('status','joined','threadId',target); end if;
 if not group_applicant_allowed(target,actor) then raise exception 'Joining unavailable' using errcode='42501'; end if;
 if (select count(*) from message_thread_members where thread_id=target)>=500 then raise exception 'Group full' using errcode='54000'; end if;
 if t.approval_required then
  if request_id is null then raise exception 'Request required' using errcode='22023'; end if;
  select * into r from group_join_requests where id=request_id;
  if found then
   if r.user_id<>actor or r.thread_id<>target then raise exception 'Request unavailable' using errcode='42501'; end if;
   return jsonb_build_object('status',case when r.status='approved' then 'renew' else r.status end,'threadId',target,'requestId',r.id);
  end if;
  select * into r from group_join_requests where thread_id=target and user_id=actor and status='pending';
  if not found then
   insert into group_join_requests(id,thread_id,user_id,invitation_token) values(request_id,target,actor,invitation) returning * into r;
   for manager in select user_id from message_thread_members where thread_id=target and role in ('owner','admin') loop
    perform create_group_event(manager,actor,'group_join_request',target,jsonb_build_object('requestId',r.id));
   end loop;
  end if;
  return jsonb_build_object('status','pending','threadId',target,'requestId',r.id);
 end if;
 insert into message_thread_members(thread_id,user_id,role) values(target,actor,'member');
 update group_join_requests set status='approved',resolved_at=clock_timestamp() where thread_id=target and user_id=actor and status='pending';
 return jsonb_build_object('status','joined','threadId',target);
end $$;
create or replace function public.notify_direct_message() returns trigger language plpgsql security definer set search_path=public as $$
declare recipient uuid;begin
 if new.receiver_id is not null then
  perform create_social_notification(new.receiver_id,new.sender_id,'message',new.thread_id::text,'New message',case when new.message_type='location' then coalesce((select full_name from profiles where id=new.sender_id),'Someone')||' shared a location.' else coalesce((select full_name from profiles where id=new.sender_id),'Someone')||' sent you a message.' end);
 elsif exists(select 1 from message_threads where id=new.thread_id and thread_type='group') then
  for recipient in select user_id from message_thread_members where thread_id=new.thread_id and user_id<>new.sender_id loop
   perform create_group_event(recipient,new.sender_id,'message',new.thread_id,jsonb_build_object('messageId',new.id));
  end loop;
 end if;return new;
end $$;
create or replace function enqueue_notification_delivery() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into notification_delivery_queue(notification_id) values(new.id) on conflict(notification_id) do nothing;return new;
end $$;
notify pgrst,'reload schema';
delete from notification_push_tokens p using notification_push_tokens newer where p.token=newer.token and (p.updated_at,p.id)<(newer.updated_at,newer.id);
create unique index if not exists notification_push_token_device_unique on notification_push_tokens(token);
drop policy if exists "Users can manage own notification push tokens" on notification_push_tokens;
create policy "Users read own push devices" on notification_push_tokens for select to authenticated using(user_id=auth.uid());
create policy "Users remove own push devices" on notification_push_tokens for delete to authenticated using(user_id=auth.uid());
alter table notification_push_tokens add column registration_version integer not null default 0 check(registration_version in (0,1));
alter table notification_push_tokens add column preferred_language text not null default 'en';
create or replace function register_notification_token(expected_user uuid,device_token text,device_platform text,device_label text,device_language text default 'en') returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or auth.uid()<>expected_user then raise exception 'Session changed' using errcode='42501';end if;
 if device_token !~ '^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$' or length(device_token)>512 then raise exception 'Invalid token' using errcode='22023';end if;
 if device_language is null or device_language not in ('en','de','es','fr','hi','it','ko','pl','ru','tr','zh') then device_language:='en';end if;
 perform pg_advisory_xact_lock(hashtextextended(device_token,0));
 delete from notification_push_tokens where token=device_token and user_id<>auth.uid();
 insert into notification_push_tokens(user_id,token,platform,device_name,registration_version,preferred_language) values(auth.uid(),device_token,left(device_platform,30),left(device_label,100),1,device_language)
 on conflict(user_id,token) do update set platform=excluded.platform,device_name=excluded.device_name,updated_at=now(),registration_version=1,preferred_language=excluded.preferred_language;
end $$;
revoke all on function register_notification_token(uuid,text,text,text,text) from public,anon,authenticated;grant execute on function register_notification_token(uuid,text,text,text,text) to authenticated;
notify pgrst,'reload schema';

commit;

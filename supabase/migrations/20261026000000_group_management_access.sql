begin;
alter table public.message_threads add column if not exists group_notice text not null default '' check(length(group_notice)<=4000);
alter table public.message_threads add column if not exists approval_required boolean not null default false;
alter table public.message_threads add column if not exists disbanded_at timestamptz;
-- NULL preserves historical access for memberships present before this rollout.
alter table public.message_thread_members add column if not exists history_visible_from timestamptz;
alter table public.message_thread_members alter column history_visible_from set default clock_timestamp();
create table public.group_join_requests (
 id uuid primary key default gen_random_uuid(),thread_id uuid not null references public.message_threads(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),resolved_at timestamptz
);
create unique index group_one_pending_request on public.group_join_requests(thread_id,user_id) where status='pending';
create table public.group_invitations (
 thread_id uuid primary key references public.message_threads(id) on delete cascade,token uuid not null unique default gen_random_uuid(),
 created_at timestamptz not null default now(),expires_at timestamptz not null default now()+interval '7 days'
);
alter table public.group_join_requests enable row level security;
alter table public.group_invitations enable row level security;
-- Account-readable revocation events survive membership deletion, unlike roster RLS.
create table public.group_access_events(user_id uuid not null references profiles(id) on delete cascade,thread_id uuid not null references message_threads(id) on delete cascade,revoked_at timestamptz not null default clock_timestamp(),primary key(user_id,thread_id));
alter table public.group_access_events enable row level security;
create policy "Read own group revocations" on public.group_access_events for select to authenticated using(user_id=auth.uid());
grant select on public.group_access_events to authenticated;
alter publication supabase_realtime add table public.group_access_events;
create or replace function public.group_membership_revoked() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from message_threads where id=old.thread_id and thread_type='group') then
  insert into group_access_events(user_id,thread_id) values(old.user_id,old.thread_id) on conflict(user_id,thread_id) do update set revoked_at=clock_timestamp();
 end if;return old;
end $$;
create trigger group_membership_revoked after delete on public.message_thread_members for each row execute function public.group_membership_revoked();

create or replace function public.is_chat_member(target uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and exists(select 1 from message_threads t where t.id=target and
  case when t.thread_type='group' then t.disbanded_at is null and exists(select 1 from message_thread_members m where m.thread_id=t.id and m.user_id=auth.uid())
  else t.user1_id=auth.uid() or t.user2_id=auth.uid() end);
$$;
create or replace function public.can_view_chat_message(target uuid,sent_at timestamptz,message_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select is_chat_member(target)
  and not exists(select 1 from message_thread_members m where m.thread_id=target and m.user_id=auth.uid() and m.history_visible_from is not null and sent_at<m.history_visible_from)
  and not exists(select 1 from message_thread_user_state s where s.thread_id=target and s.user_id=auth.uid() and (sent_at<=s.cleared_before or sent_at<=s.deleted_at))
  and not exists(select 1 from chat_message_hidden h where h.user_id=auth.uid() and h.message_id=can_view_chat_message.message_id);
$$;
drop policy if exists "Users can read their own threads" on public.message_threads;
drop policy if exists "Members can read group and private threads" on public.message_threads;
create policy "Members can read group and private threads" on public.message_threads for select to authenticated using(is_chat_member(id));
drop policy if exists "Users can update their own threads" on public.message_threads;
drop policy if exists "Members can update group and private threads" on public.message_threads;
create policy "Private participants update threads" on public.message_threads for update to authenticated using(thread_type='private' and is_chat_member(id)) with check(thread_type='private' and is_chat_member(id));
drop policy if exists "Users can insert their own threads" on public.message_threads;
drop policy if exists "Users can create group and private threads" on public.message_threads;
create policy "Private participants create threads" on public.message_threads for insert to authenticated with check(thread_type='private' and (user1_id=auth.uid() or user2_id=auth.uid()));
drop policy if exists "Users can update own memberships" on public.message_thread_members;
-- Membership/roles mutate through locked server interfaces only.
drop policy if exists "Thread members can read messages" on public.messages;
create policy "Thread members can read messages" on public.messages for select to authenticated using(can_view_chat_message(thread_id,created_at,id));
drop policy if exists "Senders can update own messages" on public.messages;
create policy "Senders can update own messages" on public.messages for update to authenticated using(sender_id=auth.uid() and can_view_chat_message(thread_id,created_at,id)) with check(sender_id=auth.uid() and is_chat_member(thread_id));
drop policy if exists "Users can update received messages" on public.messages;
create policy "Users can update received messages" on public.messages for update to authenticated using(receiver_id=auth.uid() and can_view_chat_message(thread_id,created_at,id)) with check(receiver_id=auth.uid() and is_chat_member(thread_id));
drop policy if exists "Users can create own thread state" on public.message_thread_user_state;
create policy "Users can create own thread state" on public.message_thread_user_state for insert to authenticated with check(user_id=auth.uid() and is_chat_member(thread_id));

create or replace function public.enforce_group_membership()
returns trigger language plpgsql security definer set search_path=public as $$
declare t message_threads;
begin
 select * into t from message_threads where id=new.thread_id for update;
 if t.thread_type='group' then
  if t.disbanded_at is not null then raise exception 'Conversation unavailable' using errcode='42501'; end if;
  if tg_op='INSERT' then
   if (select count(*) from message_thread_members where thread_id=t.id)>=500 then raise exception 'Group full' using errcode='54000'; end if;
   new.joined_at:=clock_timestamp();new.history_visible_from:=new.joined_at;
  elsif new.thread_id<>old.thread_id or new.user_id<>old.user_id or new.history_visible_from is distinct from old.history_visible_from or new.joined_at is distinct from old.joined_at then
   raise exception 'Membership boundary immutable' using errcode='42501';
  end if;
 end if;return new;
end $$;
create trigger enforce_group_membership before insert or update on public.message_thread_members for each row execute function public.enforce_group_membership();
create or replace function public.enforce_group_owner()
returns trigger language plpgsql security definer set search_path=public as $$
declare target uuid;
begin
 if tg_table_name='message_threads' then target:=coalesce(new.id,old.id);else target:=coalesce(new.thread_id,old.thread_id);end if;
 if exists(select 1 from message_threads where id=target and thread_type='group' and disbanded_at is null)
  and (select count(*) from message_thread_members where thread_id=target and role='owner')<>1 then
  raise exception 'Active group must have one owner' using errcode='23514';
 end if;return null;
end $$;
create constraint trigger group_members_owner after insert or update or delete on public.message_thread_members deferrable initially deferred for each row execute function public.enforce_group_owner();
create constraint trigger group_thread_owner after insert or update on public.message_threads deferrable initially deferred for each row execute function public.enforce_group_owner();
create or replace function public.enforce_group_message_access()
returns trigger language plpgsql security definer set search_path=public as $$
declare t message_threads;
begin
 select * into t from message_threads where id=new.thread_id for update;
 if t.thread_type='group' then
  if t.disbanded_at is not null or not exists(select 1 from message_thread_members where thread_id=t.id and user_id=new.sender_id) then raise exception 'Conversation unavailable' using errcode='42501'; end if;
  -- Server time prevents backdated sends crossing a joining boundary.
  new.created_at:=clock_timestamp();
 end if;return new;
end $$;
create trigger enforce_group_message_access before insert on public.messages for each row execute function public.enforce_group_message_access();

create or replace function public.get_group_management(target uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
 if not is_chat_member(target) then raise exception 'Conversation unavailable' using errcode='42501'; end if;
 select jsonb_build_object('title',t.title,'notice',t.group_notice,'approvalRequired',t.approval_required,'role',m.role,'historyVisibleFrom',m.history_visible_from,'total',(select count(*) from message_thread_members where thread_id=t.id)) into result
 from message_threads t join message_thread_members m on m.thread_id=t.id and m.user_id=auth.uid() where t.id=target and t.thread_type='group';
 if result is null then raise exception 'Conversation unavailable' using errcode='42501'; end if;return result;
end $$;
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
   perform create_social_notification(recipient,auth.uid(),'message',target::text,'New message',(select coalesce(full_name,'Someone') from profiles where id=auth.uid())||' sent you a message.');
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
   perform create_social_notification(r.user_id,auth.uid(),'message',target::text,'New message',(select coalesce(full_name,'Someone') from profiles where id=auth.uid())||' sent you a message.');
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
create or replace function public.get_group_pending_requests(target uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if get_group_management(target)->>'role' not in ('owner','admin') then raise exception 'Manager required' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'userId',r.user_id,'name',p.full_name,'avatarUrl',p.avatar_url,'createdAt',r.created_at) order by r.created_at,r.id),'[]'::jsonb) from group_join_requests r join profiles p on p.id=r.user_id where r.thread_id=target and r.status='pending');
end $$;
create or replace function public.get_chat_group(target uuid)
returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('title',t.title,'notice',t.group_notice,'members',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'handle',p.handle,'avatarUrl',p.avatar_url,'alias',m.alias,'role',m.role)),'[]'::jsonb) from message_thread_members m join profiles p on p.id=m.user_id where m.thread_id=t.id))
 from message_threads t where t.id=target and t.thread_type='group' and is_chat_member(t.id);
$$;
create or replace function public.search_own_chat_messages(search_term text,result_limit integer default 30)
returns table(message_id uuid,thread_id uuid,content text,created_at timestamptz) language sql security definer stable set search_path=public as $$
 select m.id,m.thread_id,m.content,m.created_at from messages m where length(trim(search_term))>=2 and can_view_chat_message(m.thread_id,m.created_at,m.id)
 and m.deleted_at is null and m.recalled_at is null and m.content ilike '%'||trim(search_term)||'%' order by m.created_at desc limit least(greatest(result_limit,1),100);
$$;
create or replace function public.get_group_personal_settings(target uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
 perform get_group_management(target);
 select jsonb_build_object('alias',m.alias,'muted',coalesce(s.muted_until>now(),false),'pinned',s.pinned_at is not null,'showNicknames',coalesce(s.show_nicknames,true)) into result
 from message_thread_members m left join message_thread_user_state s on s.thread_id=m.thread_id and s.user_id=m.user_id where m.thread_id=target and m.user_id=auth.uid();
 return result;
end $$;
create or replace function public.chat_notification_push_allowed(target uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from notifications n where n.id=target and (n.user_id=auth.uid() or auth.role()='service_role') and
 (n.type<>'message' or not exists(select 1 from message_threads t where t.id::text=n.entity_id and t.thread_type='group' and
 (t.disbanded_at is not null or not exists(select 1 from message_thread_members m where m.thread_id=t.id and m.user_id=n.user_id)
 or exists(select 1 from message_thread_user_state s where s.thread_id=t.id and s.user_id=n.user_id and s.muted_until>now())))));
$$;
-- Apply visibility to stored attachment references, including the uploader after leaving.
create or replace function public.can_read_chat_object(path text)
returns boolean language plpgsql stable security definer set search_path=public as $$
declare target uuid;
begin
 if split_part(path,'/',2) !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
 target:=split_part(path,'/',2)::uuid;
 if not is_chat_member(target) then return false; end if;
 if exists(select 1 from messages m where m.thread_id=target and (right(split_part(m.media_url,'?',1),length(path)+1)='/'||path or exists(select 1 from jsonb_array_elements(coalesce(m.media_attachments,'[]'::jsonb)) a where a->>'storagePath'=path))) then
  return exists(select 1 from messages m where m.thread_id=target and can_view_chat_message(m.thread_id,m.created_at,m.id) and m.deleted_at is null and m.recalled_at is null and (right(split_part(m.media_url,'?',1),length(path)+1)='/'||path or exists(select 1 from jsonb_array_elements(coalesce(m.media_attachments,'[]'::jsonb)) a where a->>'storagePath'=path)));
 end if;
 return split_part(path,'/',1)=auth.uid()::text;
end $$;
drop policy if exists "Users can read own message media" on storage.objects;
create policy "Users can read own message media" on storage.objects for select to authenticated using(bucket_id='message_media' and can_read_chat_object(name));
drop policy if exists "Users can upload own message media" on storage.objects;
create policy "Users can upload own message media" on storage.objects for insert to authenticated with check(bucket_id='message_media' and split_part(name,'/',1)=auth.uid()::text and can_read_chat_object(name));

revoke all on function public.can_view_chat_message(uuid,timestamptz,uuid),public.can_read_chat_object(text),public.get_group_management(uuid),public.update_group_details(uuid,text,text),public.manage_chat_group(uuid,text,uuid,boolean,uuid),public.get_group_pending_requests(uuid) from public;
grant execute on function public.can_view_chat_message(uuid,timestamptz,uuid),public.can_read_chat_object(text),public.get_group_management(uuid),public.update_group_details(uuid,text,text),public.manage_chat_group(uuid,text,uuid,boolean,uuid),public.get_group_pending_requests(uuid) to authenticated;
create or replace function public.recall_direct_message(message_id uuid)
returns boolean language plpgsql security definer set search_path=public as $
begin
  update public.messages set recalled_at=clock_timestamp(),content=null,media_url=null,media_type=null,location=null,media_attachments=null,shared_post_id=null,message_type='text'
  where id=message_id and sender_id=auth.uid() and public.is_chat_member(thread_id)
    and created_at>=clock_timestamp()-interval '2 minutes' and created_at<=clock_timestamp() and recalled_at is null and deleted_at is null;
  return found;
end $;
create or replace function public.enforce_chat_recall_window() returns trigger language plpgsql set search_path=public as $
begin
  if new.id is distinct from old.id or new.thread_id is distinct from old.thread_id or new.sender_id is distinct from old.sender_id or new.created_at is distinct from old.created_at then
    raise exception 'Message identity is immutable' using errcode='42501';
  end if;
  if new.recalled_at is distinct from old.recalled_at then
    if old.recalled_at is not null or new.recalled_at is null or auth.uid() is distinct from old.sender_id
      or not public.is_chat_member(old.thread_id) or old.created_at<clock_timestamp()-interval '2 minutes' or old.created_at>clock_timestamp() then
      raise exception 'Recall unavailable' using errcode='42501';
    end if;
    new.recalled_at:=clock_timestamp();new.content:=null;new.media_url:=null;new.media_type:=null;new.location:=null;new.media_attachments:=null;new.shared_post_id:=null;new.message_type:='text';
  end if;
  return new;
end $;
create or replace function public.update_group_personal_settings(target uuid, new_alias text default null, muted boolean default null, pinned boolean default null, show_nicknames boolean default null)
returns jsonb language plpgsql security definer set search_path=public as $
begin
  perform 1 from message_threads where id=target for update;
  perform get_group_personal_settings(target);
  if new_alias is not null then
    if length(trim(new_alias))>50 or new_alias ~ '[[:cntrl:]]' then raise exception 'Invalid alias' using errcode='22023'; end if;
    update message_thread_members set alias=nullif(trim(new_alias),'') where thread_id=target and user_id=auth.uid();
  end if;
  insert into message_thread_user_state(thread_id,user_id) values(target,auth.uid()) on conflict do nothing;
  update message_thread_user_state s set
    muted_until=case when muted is null then s.muted_until when muted then '9999-12-31'::timestamptz else null end,
    pinned_at=case when pinned is null then s.pinned_at when pinned then coalesce(s.pinned_at,now()) else null end,
    show_nicknames=coalesce(update_group_personal_settings.show_nicknames,s.show_nicknames), updated_at=now()
    where s.thread_id=target and s.user_id=auth.uid();
  return get_group_personal_settings(target);
end $;
notify pgrst,'reload schema';
commit;

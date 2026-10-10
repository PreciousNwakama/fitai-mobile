begin;
alter table public.group_join_requests alter column created_at set default clock_timestamp();
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check(type in ('like','comment','follow','friend_request','friend_accepted','repost','story','message','live_stream','group_invite'));
create table public.group_invitation_deliveries (
 id uuid primary key,thread_id uuid not null references message_threads(id) on delete cascade,recipient_id uuid not null references profiles(id) on delete cascade,
 sender_id uuid not null references profiles(id) on delete cascade,token uuid not null,notification_id uuid references notifications(id) on delete set null,created_at timestamptz not null default now()
);
alter table public.group_invitation_deliveries enable row level security;
create policy "Read own invitation deliveries" on public.group_invitation_deliveries for select to authenticated using(sender_id=auth.uid());
grant select on public.group_invitation_deliveries to authenticated;
create policy "Group members read current invitation" on public.group_invitations for select to authenticated using(is_chat_member(thread_id));
create policy "Applicants and managers read requests" on public.group_join_requests for select to authenticated using(user_id=auth.uid() or (is_chat_member(thread_id) and exists(select 1 from message_thread_members m where m.thread_id=group_join_requests.thread_id and m.user_id=auth.uid() and m.role in ('owner','admin'))));
grant select on public.group_invitations,public.group_join_requests to authenticated;
alter publication supabase_realtime add table public.group_invitations,public.group_join_requests;

create or replace function public.get_group_invitation(target uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare code group_invitations;stamp timestamptz:=clock_timestamp();
begin
 perform 1 from message_threads where id=target for update;
 perform get_group_management(target);
 insert into group_invitations(thread_id,created_at,expires_at) values(target,stamp,stamp+interval '7 days')
 on conflict(thread_id) do update set token=gen_random_uuid(),created_at=stamp,expires_at=stamp+interval '7 days' where group_invitations.expires_at<=stamp;
 select * into code from group_invitations where thread_id=target;
 return get_group_management(target)||jsonb_build_object('token',code.token,'expiresAt',code.expires_at);
end $$;
create or replace function public.preview_group_invitation(invitation uuid)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb;
begin
 select jsonb_build_object('threadId',t.id,'title',t.title,'total',(select count(*) from message_thread_members where thread_id=t.id),
 'approvalRequired',t.approval_required,'expiresAt',i.expires_at,'isMember',exists(select 1 from message_thread_members where thread_id=t.id and user_id=auth.uid()),
 'requestStatus',(select case when r.status='approved' then null else r.status end from group_join_requests r where r.thread_id=t.id and r.user_id=auth.uid() order by r.created_at desc,r.id desc limit 1)) into result
 from group_invitations i join message_threads t on t.id=i.thread_id where i.token=invitation and i.expires_at>clock_timestamp() and t.disbanded_at is null;
 if result is null then raise exception 'Invitation expired or unavailable' using errcode='22023'; end if;
 return result;
end $$;
create or replace function public.group_applicant_allowed(target uuid,applicant uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from profiles where id=applicant) and not exists(select 1 from message_thread_members m join message_user_blocks b
 on (b.blocker_id=m.user_id and b.blocked_id=applicant) or (b.blocked_id=m.user_id and b.blocker_id=applicant)
 where m.thread_id=target and m.role='owner');
$$;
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
   insert into group_join_requests(id,thread_id,user_id) values(request_id,target,actor) returning * into r;
   for manager in select user_id from message_thread_members where thread_id=target and role in ('owner','admin') loop
    perform create_social_notification(manager,actor,'message',target::text,'New message',(select coalesce(full_name,'Someone') from profiles where id=actor)||' sent you a message.');
   end loop;
  end if;
  return jsonb_build_object('status','pending','threadId',target,'requestId',r.id);
 end if;
 insert into message_thread_members(thread_id,user_id,role) values(target,actor,'member');
 update group_join_requests set status='approved',resolved_at=clock_timestamp() where thread_id=target and user_id=actor and status='pending';
 return jsonb_build_object('status','joined','threadId',target);
end $$;
create or replace function public.send_group_contact_invitation(target uuid,recipient uuid,request_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare actor uuid:=auth.uid();code jsonb;delivery group_invitation_deliveries;n uuid:=gen_random_uuid();actor_name text;
begin
 perform 1 from message_threads where id=target for update;
 perform get_group_management(target);
 if request_id is null then raise exception 'Request required' using errcode='22023'; end if;
 select * into delivery from group_invitation_deliveries where id=request_id;
 if found then
  if delivery.sender_id<>actor or delivery.thread_id<>target or delivery.recipient_id<>recipient then raise exception 'Delivery unavailable' using errcode='42501'; end if;
  return jsonb_build_object('status','sent','deliveryId',delivery.id);
 end if;
 if recipient=actor or exists(select 1 from message_thread_members where thread_id=target and user_id=recipient) then return jsonb_build_object('status','member'); end if;
 if not group_applicant_allowed(target,recipient) or exists(select 1 from message_user_blocks where (blocker_id=actor and blocked_id=recipient) or (blocked_id=actor and blocker_id=recipient)) then raise exception 'Invitation unavailable' using errcode='42501'; end if;
 if (select count(*) from message_thread_members where thread_id=target)>=500 then raise exception 'Group full' using errcode='54000'; end if;
 code:=get_group_invitation(target);
 select full_name into actor_name from profiles where id=actor;
 insert into notifications(id,user_id,actor_id,type,entity_id,title,message,metadata) values(n,recipient,actor,'group_invite',target::text,'New message',coalesce(actor_name,'Someone')||' sent you a message.',jsonb_build_object('groupToken',code->>'token','groupTitle',code->>'title','actorName',actor_name));
 insert into group_invitation_deliveries(id,thread_id,recipient_id,sender_id,token,notification_id) values(request_id,target,recipient,actor,(code->>'token')::uuid,n);
 return jsonb_build_object('status','sent','deliveryId',request_id);
end $$;
-- Approval also validates the owner's block policy at the point of membership creation.
create or replace function public.enforce_group_applicant() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from message_threads where id=new.thread_id and thread_type='group') and not group_applicant_allowed(new.thread_id,new.user_id) then raise exception 'Joining unavailable' using errcode='42501'; end if;return new;
end $$;
create trigger enforce_group_applicant before insert on public.message_thread_members for each row execute function public.enforce_group_applicant();
revoke all on function public.get_group_invitation(uuid),public.preview_group_invitation(uuid),public.join_group_invitation(uuid,uuid),public.send_group_contact_invitation(uuid,uuid,uuid),public.group_applicant_allowed(uuid,uuid) from public;
grant execute on function public.get_group_invitation(uuid),public.join_group_invitation(uuid,uuid),public.send_group_contact_invitation(uuid,uuid,uuid) to authenticated;
grant execute on function public.preview_group_invitation(uuid) to anon,authenticated;
create or replace function public.chat_notification_push_allowed(target uuid)
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from notifications n where n.id=target and (n.user_id=auth.uid() or auth.role()='service_role') and
 (n.type<>'message' or not exists(select 1 from message_threads t where t.id::text=n.entity_id and t.thread_type='group' and
 (t.disbanded_at is not null or not exists(select 1 from message_thread_members m where m.thread_id=t.id and m.user_id=n.user_id)
 or exists(select 1 from message_thread_user_state s where s.thread_id=t.id and s.user_id=n.user_id and s.muted_until>now())))) and
 (n.type<>'group_invite' or (not exists(select 1 from notification_preferences p where p.user_id=n.user_id and not p.community_notifications_enabled)
 and exists(select 1 from group_invitations i join message_threads t on t.id=i.thread_id
 where i.token::text=n.metadata->>'groupToken' and t.id::text=n.entity_id and i.expires_at>clock_timestamp() and t.disbanded_at is null))));
$$;
notify pgrst,'reload schema';
commit;

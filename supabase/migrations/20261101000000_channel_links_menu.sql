begin;
create table public.channel_notification_preferences (
 channel_id text not null references channels(id) on delete cascade,
 user_id uuid not null references profiles(id) on delete cascade,
 muted boolean not null default false, primary key(channel_id,user_id)
);
alter table channel_notification_preferences enable row level security;
create policy "Read own channel preferences" on channel_notification_preferences for select to authenticated using(user_id=auth.uid());
create policy "Insert own member channel preferences" on channel_notification_preferences for insert to authenticated with check(user_id=auth.uid() and is_channel_member(channel_id));
create policy "Update own member channel preferences" on channel_notification_preferences for update to authenticated using(user_id=auth.uid() and is_channel_member(channel_id)) with check(user_id=auth.uid() and is_channel_member(channel_id));
grant select,insert on channel_notification_preferences to authenticated;
grant update(muted) on channel_notification_preferences to authenticated;
grant all on channel_notification_preferences to service_role;
create table public.channel_reports (
 id uuid primary key default gen_random_uuid(), channel_id text references channels(id) on delete set null,
 reporter_id uuid not null references profiles(id) on delete cascade,
 reason text not null check(reason in ('spam','harassment','unsafe','other')),
 status text not null default 'pending' check(status in ('pending','reviewing','resolved','dismissed')),
 created_at timestamptz not null default now(), unique(channel_id,reporter_id)
);
alter table channel_reports enable row level security;
create policy "Read own channel reports" on channel_reports for select to authenticated using(reporter_id=auth.uid());
create policy "Report accessible channel" on channel_reports for insert to authenticated with check(reporter_id=auth.uid() and status='pending' and can_read_channel(channel_id));
grant select,insert on channel_reports to authenticated;
grant all on channel_reports to service_role;
create or replace function public.join_channel(target text, request_reason text default '') returns text language plpgsql security definer set search_path=public as $$
declare c channels; actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'Authentication required' using errcode='42501';end if;
 select * into c from channels where id=target for update;
 if c.id is null then raise exception 'Channel unavailable' using errcode='42501';end if;
 if is_channel_member(target) then return 'joined';end if;
 if c.visibility='private' then raise exception 'Membership required' using errcode='42501';end if;
 if length(request_reason)>1000 then raise exception 'Invalid reason';end if;
 if c.visibility='approval' or c.requires_approval then
  insert into channel_join_requests(channel_id,user_id,reason,status) values(target,actor,trim(request_reason),'pending')
   on conflict(channel_id,user_id) do update set reason=case when channel_join_requests.status='pending' then channel_join_requests.reason else excluded.reason end,status='pending';
  return 'pending';
 end if;
 insert into channel_members(channel_id,user_id,role) values(target,actor,'member') on conflict do nothing;
 return 'joined';
end $$;
create or replace function public.leave_channel(target text) returns void language plpgsql security definer set search_path=public as $$
declare c channels;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501';end if;
 select * into c from channels where id=target for update;
 if c.owner_id=auth.uid() then raise exception 'Owner cannot leave' using errcode='42501';end if;
 delete from channel_members where channel_id=target and user_id=auth.uid();
 delete from channel_join_requests where channel_id=target and user_id=auth.uid() and status='pending';
end $$;
-- Owners derive membership from channels.owner_id, so count them exactly once.
create or replace function public.channel_membership_count() returns trigger language plpgsql security definer set search_path=public as $$
declare target text:=case when tg_op='DELETE' then old.channel_id else new.channel_id end;
begin
 perform 1 from channels where id=target for update;
 update channels c set member_count=1+(select count(*) from channel_members m where m.channel_id=c.id and m.user_id<>c.owner_id) where c.id=target;
 return null;
end $$;
create trigger channel_membership_count after insert or delete on channel_members for each row execute function channel_membership_count();
create or replace function public.channel_menu_state(target text) returns jsonb language sql stable security definer set search_path=public as $$
 select jsonb_build_object('member',is_channel_member(c.id),'owner',c.owner_id=auth.uid(),'manager',can_manage_channel_posts(c.id),
 'muted',coalesce((select muted from channel_notification_preferences where channel_id=c.id and user_id=auth.uid()),false),
 'pending',exists(select 1 from channel_join_requests where channel_id=c.id and user_id=auth.uid() and status='pending'))
 from channels c where auth.uid() is not null and can_read_channel(c.id) and c.id=target;
$$;
create or replace function public.resolve_channel_link(target text, requested_post text default null) returns jsonb language sql stable security invoker set search_path=public as $$
 select jsonb_build_object('channelId',c.id,'postId',requested_post) from channels c where c.id=target and auth.uid() is not null
 and (requested_post is null or exists(select 1 from channel_posts p where p.id=requested_post and p.channel_id=c.id));
$$;
revoke all on function join_channel(text,text),leave_channel(text),channel_menu_state(text),resolve_channel_link(text,text) from public;
grant execute on function join_channel(text,text),leave_channel(text),channel_menu_state(text),resolve_channel_link(text,text) to authenticated;
-- Keep all existing group/global eligibility checks and add channel membership/mute validation.
alter function public.chat_notification_push_allowed(uuid) rename to chat_notification_push_allowed_before_channels;
create function public.chat_notification_push_allowed(target uuid) returns boolean language plpgsql stable security definer set search_path=public as $$
declare n notifications; channel text;
begin
 if not chat_notification_push_allowed_before_channels(target) then return false;end if;
 select * into n from notifications where id=target and (user_id=auth.uid() or auth.role()='service_role');
 if n.id is null then return false;end if;
 channel:=n.metadata->>'channelId';
 if channel is null and n.type like 'channel_%' then channel:=n.entity_id;end if;
 if channel is null then return true;end if;
 if not exists(select 1 from channels c where c.id=channel and (c.owner_id=n.user_id or exists(select 1 from channel_members m where m.channel_id=c.id and m.user_id=n.user_id))) then return false;end if;
 return not exists(select 1 from channel_notification_preferences where channel_id=channel and user_id=n.user_id and muted);
end $$;
revoke all on function chat_notification_push_allowed(uuid),chat_notification_push_allowed_before_channels(uuid) from public;
revoke all on function chat_notification_push_allowed_before_channels(uuid) from authenticated,service_role;
grant execute on function chat_notification_push_allowed(uuid) to authenticated,service_role;
create or replace function public.set_channel_muted(target text,new_muted boolean) returns void language plpgsql security definer set search_path=public as $ begin if auth.uid() is null or not is_channel_member(target) then raise exception 'Membership required' using errcode='42501';end if; insert into channel_notification_preferences(channel_id,user_id,muted) values(target,auth.uid(),new_muted) on conflict(channel_id,user_id) do update set muted=excluded.muted;end $; revoke all on function set_channel_muted(text,boolean) from public; grant execute on function set_channel_muted(text,boolean) to authenticated;
notify pgrst,'reload schema';
commit;

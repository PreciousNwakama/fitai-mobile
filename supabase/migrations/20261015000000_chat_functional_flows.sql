begin;
-- RLS must not query the protected membership table through its own policy.
create or replace function public.is_chat_member(target uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from message_threads t where t.id=target and
    (t.user1_id=auth.uid() or t.user2_id=auth.uid() or exists(select 1 from message_thread_members m where m.thread_id=t.id and m.user_id=auth.uid())));
$$;
revoke all on function public.is_chat_member(uuid) from public;
grant execute on function public.is_chat_member(uuid) to authenticated;
drop policy if exists "Thread members can read peer memberships" on public.message_thread_members;
create policy "Thread members can read peer memberships" on public.message_thread_members for select to authenticated using(public.is_chat_member(thread_id));
-- Membership creation is atomic and authorized by the group RPC, never self-join.
drop policy if exists "Users can create own memberships" on public.message_thread_members;
drop policy if exists "Users can insert their own messages" on public.messages;
drop policy if exists "Thread members can insert messages" on public.messages;
create policy "Thread members can insert messages" on public.messages for insert to authenticated with check(
  sender_id=auth.uid() and public.is_chat_member(thread_id) and exists(select 1 from message_threads t where t.id=thread_id and
    ((t.thread_type='group' and receiver_id is null) or (t.thread_type='private' and receiver_id=case when t.user1_id=auth.uid() then t.user2_id else t.user1_id end)))
);
create or replace function public.create_chat_group(group_title text, member_ids uuid[], request_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare actor uuid:=auth.uid(); members uuid[];
begin
  if actor is null then raise exception 'Sign in required'; end if;
  if exists(select 1 from message_threads where id=request_id and created_by=actor and thread_type='group') then return request_id; end if;
  select array_agg(distinct id) into members from unnest(member_ids) id where id<>actor;
  if length(trim(group_title)) not between 1 and 100 or coalesce(cardinality(members),0) not between 1 and 499 then raise exception 'Choose a name and 1 to 499 members'; end if;
  if exists(select 1 from unnest(members) id where not exists(select 1 from profiles p where p.id=id)) then raise exception 'Member unavailable'; end if;
  if exists(select 1 from message_user_blocks b where (b.blocker_id=actor and b.blocked_id=any(members)) or (b.blocked_id=actor and b.blocker_id=any(members))) then raise exception 'Messaging is unavailable for a selected member'; end if;
  insert into message_threads(id,user1_id,user2_id,thread_type,title,created_by,last_message_at) values(request_id,actor,null,'group',trim(group_title),actor,now());
  insert into message_thread_members(thread_id,user_id,role) values(request_id,actor,'owner');
  insert into message_thread_members(thread_id,user_id,role) select request_id,id,'member' from unnest(members) id;
  return request_id;
end $$;
revoke all on function public.create_chat_group(text,uuid[],uuid) from public;
grant execute on function public.create_chat_group(text,uuid[],uuid) to authenticated;
create table public.chat_broadcast_lists (
  id uuid primary key, owner_id uuid not null references profiles(id) on delete cascade,
  title text not null check(length(trim(title)) between 1 and 100), created_at timestamptz not null default now()
);
create table public.chat_broadcast_recipients (
  list_id uuid not null references chat_broadcast_lists(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade, primary key(list_id,user_id)
);
create table public.chat_broadcast_deliveries (
  list_id uuid not null references chat_broadcast_lists(id) on delete cascade,
  batch_id uuid not null, recipient_id uuid not null references profiles(id) on delete cascade,
  message_id uuid not null references messages(id) on delete cascade, primary key(list_id,batch_id,recipient_id)
);
alter table public.chat_broadcast_lists enable row level security;
alter table public.chat_broadcast_recipients enable row level security;
alter table public.chat_broadcast_deliveries enable row level security;
create policy "Owners read broadcast lists" on public.chat_broadcast_lists for select to authenticated using(owner_id=auth.uid());
create policy "Owners read broadcast recipients" on public.chat_broadcast_recipients for select to authenticated using(exists(select 1 from chat_broadcast_lists l where l.id=list_id and l.owner_id=auth.uid()));
grant select on public.chat_broadcast_lists,public.chat_broadcast_recipients to authenticated;
create or replace function public.create_chat_broadcast(list_title text, recipient_ids uuid[], request_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare actor uuid:=auth.uid(); recipients uuid[];
begin
  if actor is null then raise exception 'Sign in required'; end if;
  if exists(select 1 from chat_broadcast_lists where id=request_id and owner_id=actor) then return request_id; end if;
  select array_agg(distinct id) into recipients from unnest(recipient_ids) id where id<>actor;
  if length(trim(list_title)) not between 1 and 100 or coalesce(cardinality(recipients),0) not between 1 and 256 then raise exception 'Choose a name and 1 to 256 recipients'; end if;
  insert into chat_broadcast_lists(id,owner_id,title) values(request_id,actor,trim(list_title));
  insert into chat_broadcast_recipients(list_id,user_id) select request_id,id from unnest(recipients) id;
  return request_id;
end $$;
create or replace function public.send_chat_broadcast(target_list uuid, batch uuid, body text)
returns integer language plpgsql security definer set search_path=public as $$
declare actor uuid:=auth.uid(); recipient uuid; thread uuid; message uuid; count_sent integer:=0;
begin
  if actor is null or not exists(select 1 from chat_broadcast_lists where id=target_list and owner_id=actor) then raise exception 'Broadcast unavailable'; end if;
  if length(trim(body)) not between 1 and 10000 then raise exception 'Enter a message'; end if;
  -- Serialize retries of the same batch so an acknowledgement loss cannot duplicate sends.
  perform pg_advisory_xact_lock(hashtextextended(target_list::text||batch::text,0));
  for recipient in select user_id from chat_broadcast_recipients where list_id=target_list loop
    if not exists(select 1 from chat_broadcast_deliveries where list_id=target_list and batch_id=batch and recipient_id=recipient) then
      if exists(select 1 from message_user_blocks b where (b.blocker_id=actor and b.blocked_id=recipient) or (b.blocker_id=recipient and b.blocked_id=actor)) then raise exception 'Messaging is unavailable for a selected recipient'; end if;
      insert into message_threads(user1_id,user2_id,thread_type,created_by,last_message_at)
      values(least(actor,recipient),greatest(actor,recipient),'private',actor,now())
      on conflict(user1_id,user2_id) do update set last_message_at=excluded.last_message_at returning id into thread;
      insert into messages(thread_id,sender_id,receiver_id,content,message_type) values(thread,actor,recipient,trim(body),'text') returning id into message;
      insert into chat_broadcast_deliveries(list_id,batch_id,recipient_id,message_id) values(target_list,batch,recipient,message);
    end if;
    count_sent:=count_sent+1;
  end loop;
  return count_sent;
end $$;
revoke all on function public.create_chat_broadcast(text,uuid[],uuid),public.send_chat_broadcast(uuid,uuid,text) from public;
grant execute on function public.create_chat_broadcast(text,uuid[],uuid),public.send_chat_broadcast(uuid,uuid,text) to authenticated;
notify pgrst,'reload schema';
commit;

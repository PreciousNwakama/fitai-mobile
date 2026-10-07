begin;
-- Direct participants do not need an extra membership row to renew attachments.
drop policy if exists "Users can read own message media" on storage.objects;
create policy "Users can read own message media" on storage.objects for select to authenticated using (
  bucket_id='message_media' and ((storage.foldername(name))[1]=auth.uid()::text or exists(
    select 1 from public.messages m where public.is_chat_member(m.thread_id)
      and m.deleted_at is null and m.recalled_at is null
      and m.thread_id::text=(storage.foldername(storage.objects.name))[2]
      and split_part(m.media_url,'?',1) like '%/'||storage.objects.name
  ))
);
create table public.chat_message_hidden (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key(message_id,user_id)
);
alter table public.chat_message_hidden enable row level security;
create policy "Read own hidden messages" on public.chat_message_hidden for select to authenticated using(user_id=auth.uid());
grant select on public.chat_message_hidden to authenticated;
drop policy if exists "Thread members can read messages" on public.messages;
drop policy if exists "Users can read their own messages" on public.messages;
create policy "Thread members can read messages" on public.messages for select to authenticated using(
  public.is_chat_member(thread_id) and not exists(select 1 from public.chat_message_hidden h where h.message_id=messages.id and h.user_id=auth.uid())
);
create or replace function public.hide_chat_message(target uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from messages where id=target and public.is_chat_member(thread_id)) then raise exception 'Message unavailable'; end if;
  insert into chat_message_hidden(message_id,user_id) values(target,auth.uid()) on conflict do nothing;
end $$;
create or replace function public.mark_chat_read(target uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_chat_member(target) then raise exception 'Conversation unavailable'; end if;
  if not exists(select 1 from messages m join message_threads t on t.id=m.thread_id where m.thread_id=target and m.deleted_at is null and m.recalled_at is null and m.sender_id<>auth.uid()
    and not exists(select 1 from chat_message_hidden h where h.message_id=m.id and h.user_id=auth.uid())
    and ((t.thread_type='private' and m.receiver_id=auth.uid() and m.read_at is null)
      or (t.thread_type='group' and m.created_at>coalesce((select s.last_read_at from message_thread_user_state s where s.thread_id=target and s.user_id=auth.uid()),'-infinity'::timestamptz))))
    and not exists(select 1 from message_thread_user_state where thread_id=target and user_id=auth.uid() and marked_unread) then return; end if;
  update messages set read_at=now() where thread_id=target and receiver_id=auth.uid() and read_at is null;
  insert into message_thread_user_state(thread_id,user_id,last_read_at,marked_unread,updated_at) values(target,auth.uid(),now(),false,now())
  on conflict(thread_id,user_id) do update set last_read_at=excluded.last_read_at,marked_unread=false,updated_at=excluded.updated_at;
end $$;
revoke all on function public.hide_chat_message(uuid) from public;
grant execute on function public.hide_chat_message(uuid) to authenticated;
notify pgrst,'reload schema';
commit;

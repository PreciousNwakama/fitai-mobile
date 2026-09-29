alter table public.messages
  add column if not exists reply_to_id uuid references public.messages(id) on delete set null,
  add column if not exists recalled_at timestamptz;

drop policy if exists "Senders can update own messages" on public.messages;
create policy "Senders can update own messages"
  on public.messages for update
  using (auth.uid() = sender_id)
  with check (auth.uid() = sender_id);

create or replace function public.recall_direct_message(message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.messages
  set recalled_at = now(), content = null, media_url = null, media_type = null, location = null
  where id = message_id
    and sender_id = auth.uid()
    and created_at >= now() - interval '2 minutes'
    and recalled_at is null
    and deleted_at is null;
  return found;
end;
$$;

revoke all on function public.recall_direct_message(uuid) from public;
grant execute on function public.recall_direct_message(uuid) to authenticated;

create index if not exists messages_reply_to_id_idx on public.messages(reply_to_id);

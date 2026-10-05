-- Voice recordings use AAC in an M4A container (audio/mp4), already allowed
-- by the private message_media bucket. No new public storage is introduced.
begin;
alter table public.messages drop constraint if exists messages_message_type_check;
alter table public.messages add constraint messages_message_type_check
  check (message_type in ('text', 'image', 'video', 'voice', 'location', 'shared_post'));

-- Signed URLs contain a query token. Match their path, and require membership
-- in the exact thread associated with the message before allowing renewal.
drop policy if exists "Users can read own message media" on storage.objects;
create policy "Users can read own message media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'message_media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1 from public.messages message
        join public.message_thread_members membership on membership.thread_id = message.thread_id
        where membership.user_id = auth.uid()
          and message.deleted_at is null
          and message.recalled_at is null
          and message.thread_id::text = (storage.foldername(storage.objects.name))[2]
          and split_part(message.media_url, '?', 1) like '%/' || storage.objects.name
      )
    )
  );
commit;

begin;
alter table public.messages add column if not exists media_attachments jsonb;
alter table public.messages drop constraint if exists messages_message_type_check;
alter table public.messages add constraint messages_message_type_check check(message_type in ('text','image','video','voice','location','shared_post','album'));
create or replace function public.validate_chat_album() returns trigger language plpgsql set search_path=public as $$
declare item jsonb; position integer := 0; expected text;
begin
  if new.recalled_at is not null then new.media_attachments := null; return new; end if;
  if new.media_attachments is null then return new; end if;
  if jsonb_typeof(new.media_attachments)<>'array' then raise exception 'Invalid album'; end if;
  if jsonb_array_length(new.media_attachments) not between 1 and 10 or new.message_type<>'album' then raise exception 'Invalid album'; end if;
  for item in select value from jsonb_array_elements(new.media_attachments) loop
    if coalesce(item->>'type','') not in ('image','video','file') then raise exception 'Invalid attachment'; end if;
    expected := new.sender_id::text||'/'||new.thread_id::text||'/'||new.id::text||'_'||position::text||case when item->>'type'='video' then '.mp4' else '.jpg' end;
    if item->>'storagePath' is distinct from expected or coalesce(split_part(item->>'uri','?',1),'') not like '%/object/sign/message_media/'||expected then raise exception 'Invalid attachment ownership'; end if;
    if not exists(select 1 from storage.objects where bucket_id='message_media' and name=expected) then raise exception 'Attachment missing'; end if;
    position := position+1;
  end loop;
  return new;
end $$;
create trigger validate_chat_album_trigger before insert or update on public.messages for each row execute function public.validate_chat_album();
drop policy if exists "Users can read own message media" on storage.objects;
create policy "Users can read own message media" on storage.objects for select to authenticated using (
  bucket_id='message_media' and ((storage.foldername(name))[1]=auth.uid()::text or exists(
    select 1 from public.messages m where public.is_chat_member(m.thread_id) and m.deleted_at is null and m.recalled_at is null
    and m.thread_id::text=(storage.foldername(storage.objects.name))[2]
    and (split_part(m.media_url,'?',1) like '%/'||storage.objects.name or exists(select 1 from jsonb_array_elements(coalesce(m.media_attachments,'[]'::jsonb)) a where a->>'storagePath'=storage.objects.name))
  ))
);
notify pgrst,'reload schema';
commit;

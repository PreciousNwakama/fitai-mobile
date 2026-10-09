begin;
alter table public.messages drop constraint if exists messages_content_or_media;
alter table public.messages add constraint messages_content_or_media check (
  recalled_at is not null or content is not null or media_url is not null or location is not null or shared_post_id is not null
  or case when jsonb_typeof(media_attachments)='array' then jsonb_array_length(media_attachments)>0 else false end
);
create or replace function public.recall_direct_message(message_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
begin
  update public.messages set recalled_at=now(),content=null,media_url=null,media_type=null,location=null,media_attachments=null,shared_post_id=null,message_type='text'
  where id=message_id and sender_id=auth.uid() and public.is_chat_member(thread_id)
    and created_at>=now()-interval '2 minutes' and created_at<=now() and recalled_at is null and deleted_at is null;
  return found;
end $$;
revoke all on function public.recall_direct_message(uuid) from public;
grant execute on function public.recall_direct_message(uuid) to authenticated;
create or replace function public.enforce_chat_recall_window() returns trigger language plpgsql set search_path=public as $$
begin
  if new.id is distinct from old.id or new.thread_id is distinct from old.thread_id or new.sender_id is distinct from old.sender_id or new.created_at is distinct from old.created_at then
    raise exception 'Message identity is immutable' using errcode='42501';
  end if;
  if new.recalled_at is distinct from old.recalled_at then
    if old.recalled_at is not null or new.recalled_at is null or auth.uid() is distinct from old.sender_id
      or not public.is_chat_member(old.thread_id) or old.created_at<now()-interval '2 minutes' or old.created_at>now() then
      raise exception 'Recall unavailable' using errcode='42501';
    end if;
    new.recalled_at:=now();new.content:=null;new.media_url:=null;new.media_type:=null;new.location:=null;new.media_attachments:=null;new.shared_post_id:=null;new.message_type:='text';
  end if;
  return new;
end $$;
drop trigger if exists enforce_chat_recall_window_trigger on public.messages;
create trigger enforce_chat_recall_window_trigger before update on public.messages for each row execute function public.enforce_chat_recall_window();
notify pgrst,'reload schema';
commit;

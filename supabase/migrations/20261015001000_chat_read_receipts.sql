begin;
alter table public.message_thread_user_state add column if not exists last_read_at timestamptz;
create or replace function public.mark_chat_read(target uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_chat_member(target) then raise exception 'Conversation unavailable'; end if;
  update messages set read_at=now() where thread_id=target and receiver_id=auth.uid() and read_at is null;
  insert into message_thread_user_state(thread_id,user_id,last_read_at,marked_unread,updated_at) values(target,auth.uid(),now(),false,now())
  on conflict(thread_id,user_id) do update set last_read_at=excluded.last_read_at,marked_unread=false,updated_at=excluded.updated_at;
end $$;
create or replace function public.get_chat_group(target uuid)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object('title',t.title,'members',(select jsonb_agg(jsonb_build_object('id',p.id,'name',p.full_name,'handle',p.handle,'avatarUrl',p.avatar_url,'role',m.role)) from message_thread_members m join profiles p on p.id=m.user_id where m.thread_id=t.id))
  from message_threads t where t.id=target and t.thread_type='group' and public.is_chat_member(t.id);
$$;
revoke all on function public.mark_chat_read(uuid),public.get_chat_group(uuid) from public;
grant execute on function public.mark_chat_read(uuid),public.get_chat_group(uuid) to authenticated;
create or replace function public.update_chat_thread_activity()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  update message_threads set last_message_at=greatest(last_message_at,new.created_at) where id=new.thread_id;
  return new;
end $$;
revoke all on function public.update_chat_thread_activity() from public;
drop trigger if exists chat_thread_activity on public.messages;
create trigger chat_thread_activity after insert on public.messages for each row execute function public.update_chat_thread_activity();
notify pgrst,'reload schema';
commit;

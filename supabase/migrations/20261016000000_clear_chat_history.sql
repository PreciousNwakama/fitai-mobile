begin;
create or replace function public.clear_chat_history(target uuid)
returns timestamptz language plpgsql security definer set search_path=public as $$
declare cutoff timestamptz:=clock_timestamp(); actor uuid:=auth.uid();
begin
  if actor is null or not public.is_chat_member(target) then
    raise exception 'Conversation unavailable' using errcode='42501';
  end if;
  insert into public.message_thread_user_state(thread_id,user_id,cleared_before,marked_unread,last_read_at,updated_at)
    values(target,actor,cutoff,false,cutoff,cutoff)
  on conflict(thread_id,user_id) do update set
    cleared_before=greatest(message_thread_user_state.cleared_before,excluded.cleared_before),
    last_read_at=greatest(message_thread_user_state.last_read_at,excluded.last_read_at),
    marked_unread=false, updated_at=excluded.updated_at
  returning cleared_before into cutoff;
  return cutoff;
end $$;
revoke all on function public.clear_chat_history(uuid) from public;
grant execute on function public.clear_chat_history(uuid) to authenticated;
notify pgrst,'reload schema';
commit;

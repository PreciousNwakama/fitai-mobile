-- A host-created live session is inserted directly in the live state, so notify
-- followers on both that path and later scheduled -> live transitions.
create or replace function public.notify_live_session_started() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  follower record;
  host_name text;
  should_notify boolean := false;
begin
  should_notify := new.status = 'live' and (
    tg_op = 'INSERT' or old.status is distinct from new.status
  );
  if should_notify then
    select coalesce(full_name, 'A creator') into host_name
    from public.profiles where id = new.host_id;
    for follower in
      select follower_id from public.social_follows
      where following_id = new.host_id and status = 'following'
    loop
      perform public.create_social_notification(
        follower.follower_id,
        new.host_id,
        'live_stream',
        new.id::text,
        'Live now',
        host_name || ' started a live session.'
      );
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists live_session_started_notification on public.live_sessions;
create trigger live_session_started_notification
  after insert or update of status on public.live_sessions
  for each row execute function public.notify_live_session_started();

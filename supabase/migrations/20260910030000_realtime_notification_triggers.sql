-- Fan out direct-message and live-session activity to the notification inbox.
-- The delivery queue created in 20260910020000 then handles push delivery.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check
  check (type in ('like', 'comment', 'follow', 'friend_request', 'friend_accepted', 'repost', 'story', 'message', 'live_stream'));

create or replace function public.notify_direct_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  actor_name text;
begin
  select coalesce(full_name, 'Someone') into actor_name
  from public.profiles where id = new.sender_id;
  perform public.create_social_notification(
    new.receiver_id,
    new.sender_id,
    'message',
    new.thread_id::text,
    'New message',
    actor_name || ' sent you a message.'
  );
  return new;
end;
$$;

drop trigger if exists direct_message_notification on public.messages;
create trigger direct_message_notification
  after insert on public.messages
  for each row execute function public.notify_direct_message();

create or replace function public.notify_live_session_started() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  follower record;
  host_name text;
begin
  if new.status = 'live' and (old.status is distinct from new.status) then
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
  after update of status on public.live_sessions
  for each row execute function public.notify_live_session_started();

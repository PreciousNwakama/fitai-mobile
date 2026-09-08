-- Server-generated notification inbox for community and friendship activity.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  type text not null check (type in ('like', 'comment', 'follow', 'friend_request', 'friend_accepted', 'repost', 'story')),
  entity_id text,
  title text not null,
  message text not null,
  metadata jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications(user_id, read_at) where read_at is null;
alter table public.notifications enable row level security;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select using (auth.uid() = user_id);
drop policy if exists "Users update own notifications" on public.notifications;
create policy "Users update own notifications" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications" on public.notifications for delete using (auth.uid() = user_id);

create or replace function public.create_social_notification(
  target_user_id uuid,
  actor_user_id uuid,
  notification_type text,
  content_id text,
  notification_title text,
  notification_message text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if target_user_id is null or actor_user_id is null or target_user_id = actor_user_id then return; end if;
  if exists (select 1 from public.notification_preferences p where p.user_id = target_user_id and p.community_notifications_enabled = false) then return; end if;
  insert into public.notifications(user_id, actor_id, type, entity_id, title, message)
  values (target_user_id, actor_user_id, notification_type, content_id, notification_title, notification_message);
end;
$$;
revoke all on function public.create_social_notification(uuid, uuid, text, text, text, text) from public;

create or replace function public.notify_community_like() returns trigger language plpgsql security definer set search_path = public as $$
declare owner_id uuid; actor_name text;
begin
  select user_id into owner_id from public.community_posts where id = new.post_id;
  select coalesce(full_name, 'Someone') into actor_name from public.profiles where id = new.user_id;
  perform public.create_social_notification(owner_id, new.user_id, 'like', new.post_id::text, 'New reaction', actor_name || ' liked your post.');
  return new;
end; $$;
drop trigger if exists community_like_notification on public.community_likes;
create trigger community_like_notification after insert on public.community_likes for each row execute function public.notify_community_like();

create or replace function public.notify_community_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare owner_id uuid; actor_name text;
begin
  select user_id into owner_id from public.community_posts where id = new.post_id;
  select coalesce(full_name, 'Someone') into actor_name from public.profiles where id = new.user_id;
  perform public.create_social_notification(owner_id, new.user_id, 'comment', new.post_id::text, 'New comment', actor_name || ' commented on your post.');
  return new;
end; $$;
drop trigger if exists community_comment_notification on public.community_comments;
create trigger community_comment_notification after insert on public.community_comments for each row execute function public.notify_community_comment();

create or replace function public.notify_follow() returns trigger language plpgsql security definer set search_path = public as $$
declare actor_name text;
begin
  select coalesce(full_name, 'Someone') into actor_name from public.profiles where id = new.follower_id;
  perform public.create_social_notification(new.following_id, new.follower_id, 'follow', new.follower_id::text, 'New follower', actor_name || ' started following you.');
  return new;
end; $$;
drop trigger if exists social_follow_notification on public.social_follows;
create trigger social_follow_notification after insert on public.social_follows for each row when (new.status = 'following') execute function public.notify_follow();

create or replace function public.notify_friend_request() returns trigger language plpgsql security definer set search_path = public as $$
declare actor_name text;
begin
  select coalesce(full_name, 'Someone') into actor_name from public.profiles where id = new.requester_id;
  perform public.create_social_notification(new.recipient_id, new.requester_id, 'friend_request', new.id::text, 'Friend request', actor_name || ' sent you a friend request.');
  return new;
end; $$;
drop trigger if exists friend_request_notification on public.friend_requests;
create trigger friend_request_notification after insert on public.friend_requests for each row execute function public.notify_friend_request();

do $$ begin
  begin alter publication supabase_realtime add table public.notifications; exception when duplicate_object then null; end;
end $$;

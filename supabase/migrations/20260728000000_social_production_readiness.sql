alter table public.calendar_events
  drop constraint if exists calendar_events_type_check;

alter table public.calendar_events
  add constraint calendar_events_type_check
  check (type in ('workout', 'meal', 'meal_plan', 'reminder', 'recovery', 'appointment'));

alter table public.profiles
  add column if not exists handle text,
  add column if not exists is_creator boolean not null default false,
  add column if not exists is_verified boolean not null default false,
  add column if not exists creator_category text,
  add column if not exists bio text,
  add column if not exists cover_url text;

create unique index if not exists profiles_handle_unique_idx
  on public.profiles (lower(handle))
  where handle is not null;

alter table public.message_threads
  add column if not exists thread_type text not null default 'private',
  add column if not exists title text,
  add column if not exists avatar_url text,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists archived_for uuid[] not null default '{}'::uuid[];

alter table public.message_threads
  alter column user2_id drop not null;

alter table public.message_threads
  drop constraint if exists message_threads_distinct_users;

alter table public.message_threads
  add constraint message_threads_distinct_users
  check (user2_id is null or user1_id <> user2_id);

alter table public.message_threads
  drop constraint if exists message_threads_thread_type_check;

alter table public.message_threads
  add constraint message_threads_thread_type_check
  check (thread_type in ('private', 'group', 'archived'));

alter table public.messages
  alter column receiver_id drop not null;

alter table public.messages
  add column if not exists media_type text,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.messages
  drop constraint if exists messages_media_type_check;

alter table public.messages
  add constraint messages_media_type_check
  check (media_type is null or media_type in ('image', 'video', 'file', 'voice'));

create table if not exists public.message_thread_members (
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  archived boolean not null default false,
  muted boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);

alter table public.message_thread_members enable row level security;

create index if not exists message_thread_members_user_id_idx
  on public.message_thread_members(user_id, archived, joined_at desc);

drop policy if exists "Users can read memberships they belong to" on public.message_thread_members;
create policy "Users can read memberships they belong to"
  on public.message_thread_members
  for select
  using (auth.uid() = user_id);

drop policy if exists "Thread members can read peer memberships" on public.message_thread_members;
create policy "Thread members can read peer memberships"
  on public.message_thread_members
  for select
  using (
    exists (
      select 1
      from public.message_thread_members own_membership
      where own_membership.thread_id = message_thread_members.thread_id
        and own_membership.user_id = auth.uid()
    )
  );

drop policy if exists "Users can create own memberships" on public.message_thread_members;
create policy "Users can create own memberships"
  on public.message_thread_members
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own memberships" on public.message_thread_members;
create policy "Users can update own memberships"
  on public.message_thread_members
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Members can read group and private threads" on public.message_threads;
create policy "Members can read group and private threads"
  on public.message_threads
  for select
  using (
    auth.uid() = user1_id
    or auth.uid() = user2_id
    or exists (
      select 1
      from public.message_thread_members membership
      where membership.thread_id = message_threads.id
        and membership.user_id = auth.uid()
    )
  );

drop policy if exists "Users can create group and private threads" on public.message_threads;
create policy "Users can create group and private threads"
  on public.message_threads
  for insert
  with check (
    auth.uid() = user1_id
    or auth.uid() = user2_id
    or auth.uid() = created_by
  );

drop policy if exists "Members can update group and private threads" on public.message_threads;
create policy "Members can update group and private threads"
  on public.message_threads
  for update
  using (
    auth.uid() = user1_id
    or auth.uid() = user2_id
    or exists (
      select 1
      from public.message_thread_members membership
      where membership.thread_id = message_threads.id
        and membership.user_id = auth.uid()
        and membership.role in ('owner', 'admin')
    )
  )
  with check (
    auth.uid() = user1_id
    or auth.uid() = user2_id
    or exists (
      select 1
      from public.message_thread_members membership
      where membership.thread_id = message_threads.id
        and membership.user_id = auth.uid()
        and membership.role in ('owner', 'admin')
    )
  );

drop policy if exists "Thread members can read messages" on public.messages;
create policy "Thread members can read messages"
  on public.messages
  for select
  using (
    auth.uid() = sender_id
    or auth.uid() = receiver_id
    or exists (
      select 1
      from public.message_thread_members membership
      where membership.thread_id = messages.thread_id
        and membership.user_id = auth.uid()
    )
  );

drop policy if exists "Thread members can insert messages" on public.messages;
create policy "Thread members can insert messages"
  on public.messages
  for insert
  with check (
    auth.uid() = sender_id
    and (
      receiver_id is not null
      or exists (
        select 1
        from public.message_thread_members membership
        where membership.thread_id = messages.thread_id
          and membership.user_id = auth.uid()
      )
    )
  );

create table if not exists public.social_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'following' check (status in ('following', 'requested', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint social_follows_distinct_users check (follower_id <> following_id)
);

alter table public.social_follows enable row level security;

create index if not exists social_follows_following_id_idx
  on public.social_follows(following_id, status, created_at desc);

drop policy if exists "Users can read follows involving them" on public.social_follows;
create policy "Users can read follows involving them"
  on public.social_follows
  for select
  using (auth.uid() = follower_id or auth.uid() = following_id);

drop policy if exists "Users can create own follows" on public.social_follows;
create policy "Users can create own follows"
  on public.social_follows
  for insert
  with check (auth.uid() = follower_id);

drop policy if exists "Users can update own follows" on public.social_follows;
create policy "Users can update own follows"
  on public.social_follows
  for update
  using (auth.uid() = follower_id)
  with check (auth.uid() = follower_id);

drop policy if exists "Users can delete own follows" on public.social_follows;
create policy "Users can delete own follows"
  on public.social_follows
  for delete
  using (auth.uid() = follower_id);

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friend_requests_distinct_users check (requester_id <> recipient_id)
);

alter table public.friend_requests enable row level security;

create unique index if not exists friend_requests_unique_pair_idx
  on public.friend_requests(requester_id, recipient_id);

drop policy if exists "Users can read friend requests involving them" on public.friend_requests;
create policy "Users can read friend requests involving them"
  on public.friend_requests
  for select
  using (auth.uid() = requester_id or auth.uid() = recipient_id);

drop policy if exists "Users can create own friend requests" on public.friend_requests;
create policy "Users can create own friend requests"
  on public.friend_requests
  for insert
  with check (auth.uid() = requester_id);

drop policy if exists "Users can update received friend requests" on public.friend_requests;
create policy "Users can update received friend requests"
  on public.friend_requests
  for update
  using (auth.uid() = recipient_id or auth.uid() = requester_id)
  with check (auth.uid() = recipient_id or auth.uid() = requester_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('message_media', 'message_media', false, 16777216, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'audio/mpeg', 'audio/mp4'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload own message media" on storage.objects;
create policy "Users can upload own message media"
  on storage.objects
  for insert
  with check (
    bucket_id = 'message_media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can read own message media" on storage.objects;
create policy "Users can read own message media"
  on storage.objects
  for select
  using (
    bucket_id = 'message_media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
        from public.messages message
        join public.message_thread_members membership
          on membership.thread_id = message.thread_id
        where message.media_url like '%' || storage.objects.name
          and membership.user_id = auth.uid()
      )
    )
  );

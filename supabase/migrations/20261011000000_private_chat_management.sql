create table if not exists public.message_thread_user_state (
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  archived_at timestamptz,
  muted_until timestamptz,
  pinned_at timestamptz,
  marked_unread boolean not null default false,
  cleared_before timestamptz,
  deleted_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);

create index if not exists message_thread_user_state_inbox_idx
  on public.message_thread_user_state(user_id, archived_at, pinned_at desc, updated_at desc);

alter table public.message_thread_user_state enable row level security;

create table if not exists public.message_user_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.message_user_blocks enable row level security;
drop policy if exists "Users manage own chat blocks" on public.message_user_blocks;
create policy "Users manage own chat blocks" on public.message_user_blocks for all
  using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

create table if not exists public.message_thread_reports (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('spam', 'harassment', 'unsafe_content', 'other')),
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (thread_id, reporter_id)
);
alter table public.message_thread_reports enable row level security;
drop policy if exists "Users read own chat reports" on public.message_thread_reports;
create policy "Users read own chat reports" on public.message_thread_reports for select using (auth.uid() = reporter_id);
drop policy if exists "Users create own chat reports" on public.message_thread_reports;
create policy "Users create own chat reports" on public.message_thread_reports for insert with check (
  auth.uid() = reporter_id and exists (
    select 1 from public.message_threads t where t.id = thread_id and (t.user1_id = auth.uid() or t.user2_id = auth.uid())
  )
);

create or replace function public.prevent_blocked_private_messages()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.receiver_id is not null and exists (
    select 1 from public.message_user_blocks b
    where (b.blocker_id = new.receiver_id and b.blocked_id = new.sender_id)
       or (b.blocker_id = new.sender_id and b.blocked_id = new.receiver_id)
  ) then raise exception 'Private messaging is unavailable'; end if;
  return new;
end;
$$;
revoke all on function public.prevent_blocked_private_messages() from public;
drop trigger if exists prevent_blocked_private_messages_trigger on public.messages;
create trigger prevent_blocked_private_messages_trigger before insert on public.messages
for each row execute function public.prevent_blocked_private_messages();

drop policy if exists "Users can read own thread state" on public.message_thread_user_state;
create policy "Users can read own thread state" on public.message_thread_user_state
  for select using (auth.uid() = user_id);
drop policy if exists "Users can create own thread state" on public.message_thread_user_state;
create policy "Users can create own thread state" on public.message_thread_user_state
  for insert with check (
    auth.uid() = user_id and exists (
      select 1 from public.message_threads t
      where t.id = thread_id and (
        t.user1_id = auth.uid() or t.user2_id = auth.uid() or exists (
          select 1 from public.message_thread_members m
          where m.thread_id = t.id and m.user_id = auth.uid()
        )
      )
    )
  );
drop policy if exists "Users can update own thread state" on public.message_thread_user_state;
create policy "Users can update own thread state" on public.message_thread_user_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete own thread state" on public.message_thread_user_state;
create policy "Users can delete own thread state" on public.message_thread_user_state
  for delete using (auth.uid() = user_id);

insert into public.message_thread_user_state(thread_id, user_id, archived_at)
select t.id, participant.user_id, now()
from public.message_threads t
cross join lateral (values (t.user1_id), (t.user2_id)) participant(user_id)
where t.thread_type = 'archived' and participant.user_id is not null
on conflict (thread_id, user_id) do update set archived_at = coalesce(message_thread_user_state.archived_at, excluded.archived_at);

update public.message_threads set thread_type = 'private' where thread_type = 'archived';

create or replace function public.search_chat_directory(search_term text, result_limit integer default 40)
returns table(id uuid, full_name text, handle text, avatar_url text, relationship text)
language sql security definer stable set search_path = public as $$
  with related as (
    select case when f.requester_id = auth.uid() then f.recipient_id else f.requester_id end id, 'friend'::text relationship
    from public.friend_requests f
    where f.status = 'accepted' and (f.requester_id = auth.uid() or f.recipient_id = auth.uid())
    union
    select sf.following_id, 'following' from public.social_follows sf where sf.follower_id = auth.uid() and sf.status = 'following'
    union
    select sf.follower_id, 'follower' from public.social_follows sf where sf.following_id = auth.uid() and sf.status = 'following'
    union
    select case when t.user1_id = auth.uid() then t.user2_id else t.user1_id end, 'recent'
    from public.message_threads t where t.thread_type = 'private' and (t.user1_id = auth.uid() or t.user2_id = auth.uid())
  ), ranked as (
    select distinct on (r.id) r.id, r.relationship,
      case r.relationship when 'friend' then 1 when 'recent' then 2 when 'following' then 3 else 4 end priority
    from related r where r.id is not null and r.id <> auth.uid()
    order by r.id, priority
  )
  select p.id, coalesce(p.full_name, 'Peefit member'), p.handle, p.avatar_url, ranked.relationship
  from ranked join public.profiles p on p.id = ranked.id
  where not exists (select 1 from public.message_user_blocks b where (b.blocker_id = auth.uid() and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = auth.uid()))
    and (coalesce(trim(search_term), '') = ''
     or p.full_name ilike '%' || trim(search_term) || '%'
     or p.handle ilike '%' || trim(leading '@' from search_term) || '%')
  order by ranked.priority, lower(coalesce(p.full_name, p.handle, ''))
  limit least(greatest(result_limit, 1), 100);
$$;
revoke all on function public.search_chat_directory(text, integer) from public;
grant execute on function public.search_chat_directory(text, integer) to authenticated;

create or replace function public.search_own_chat_messages(search_term text, result_limit integer default 30)
returns table(message_id uuid, thread_id uuid, content text, created_at timestamptz)
language sql security definer stable set search_path = public as $$
  select m.id, m.thread_id, m.content, m.created_at
  from public.messages m
  join public.message_threads t on t.id = m.thread_id
  left join public.message_thread_user_state s on s.thread_id = t.id and s.user_id = auth.uid()
  where length(trim(search_term)) >= 2
    and m.deleted_at is null
    and m.content ilike '%' || trim(search_term) || '%'
    and (t.user1_id = auth.uid() or t.user2_id = auth.uid() or exists (
      select 1 from public.message_thread_members mm where mm.thread_id = t.id and mm.user_id = auth.uid()
    ))
    and (s.cleared_before is null or m.created_at > s.cleared_before)
    and (s.deleted_at is null or m.created_at > s.deleted_at)
  order by m.created_at desc
  limit least(greatest(result_limit, 1), 100);
$$;
revoke all on function public.search_own_chat_messages(text, integer) from public;
grant execute on function public.search_own_chat_messages(text, integer) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_thread_user_state') then
    alter publication supabase_realtime add table public.message_thread_user_state;
  end if;
end $$;

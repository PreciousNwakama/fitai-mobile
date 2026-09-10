-- Realtime viewer/chat state for live community sessions.
create table if not exists public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'ended')),
  poster_url text,
  stream_url text,
  viewer_count integer not null default 0 check (viewer_count >= 0),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists live_sessions_status_idx on public.live_sessions(status, started_at desc);
create index if not exists live_sessions_host_idx on public.live_sessions(host_id, created_at desc);

create table if not exists public.live_session_viewers (
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (session_id, user_id)
);

create table if not exists public.live_session_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.live_sessions(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(trim(content)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists live_session_messages_session_idx on public.live_session_messages(session_id, created_at asc);

alter table public.live_sessions enable row level security;
alter table public.live_session_viewers enable row level security;
alter table public.live_session_messages enable row level security;

drop policy if exists "Authenticated users read live sessions" on public.live_sessions;
create policy "Authenticated users read live sessions" on public.live_sessions for select to authenticated using (status in ('scheduled', 'live') or host_id = auth.uid());
drop policy if exists "Hosts manage live sessions" on public.live_sessions;
create policy "Hosts manage live sessions" on public.live_sessions for all using (host_id = auth.uid()) with check (host_id = auth.uid());

drop policy if exists "Viewers read live viewers" on public.live_session_viewers;
create policy "Viewers read live viewers" on public.live_session_viewers for select to authenticated using (exists (select 1 from public.live_sessions s where s.id = session_id and (s.status in ('scheduled', 'live') or s.host_id = auth.uid())));
drop policy if exists "Users manage own live viewer state" on public.live_session_viewers;
create policy "Users manage own live viewer state" on public.live_session_viewers for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Viewers read live chat" on public.live_session_messages;
create policy "Viewers read live chat" on public.live_session_messages for select to authenticated using (exists (select 1 from public.live_session_viewers v where v.session_id = live_session_messages.session_id and v.user_id = auth.uid() and v.left_at is null) or exists (select 1 from public.live_sessions s where s.id = session_id and s.host_id = auth.uid()));
drop policy if exists "Viewers send live chat" on public.live_session_messages;
create policy "Viewers send live chat" on public.live_session_messages for insert to authenticated with check (sender_id = auth.uid() and (exists (select 1 from public.live_session_viewers v where v.session_id = live_session_messages.session_id and v.user_id = auth.uid() and v.left_at is null) or exists (select 1 from public.live_sessions s where s.id = session_id and s.host_id = auth.uid())));

create or replace function public.join_live_session(p_session_id uuid) returns integer language plpgsql security definer set search_path = public as $$
declare active_count integer;
begin
  if not exists (select 1 from public.live_sessions where id = p_session_id and status = 'live') then raise exception 'Live session is not active'; end if;
  insert into public.live_session_viewers(session_id, user_id, joined_at, left_at) values (p_session_id, auth.uid(), now(), null)
    on conflict (session_id, user_id) do update set joined_at = excluded.joined_at, left_at = null;
  select count(*) into active_count from public.live_session_viewers where session_id = p_session_id and left_at is null;
  update public.live_sessions set viewer_count = active_count, updated_at = now() where id = p_session_id;
  return active_count;
end; $$;
revoke all on function public.join_live_session(uuid) from public;
grant execute on function public.join_live_session(uuid) to authenticated;

create or replace function public.leave_live_session(p_session_id uuid) returns integer language plpgsql security definer set search_path = public as $$
declare active_count integer;
begin
  update public.live_session_viewers set left_at = now() where session_id = p_session_id and user_id = auth.uid() and left_at is null;
  select count(*) into active_count from public.live_session_viewers where session_id = p_session_id and left_at is null;
  update public.live_sessions set viewer_count = active_count, updated_at = now() where id = p_session_id;
  return active_count;
end; $$;
revoke all on function public.leave_live_session(uuid) from public;
grant execute on function public.leave_live_session(uuid) to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.live_sessions; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.live_session_messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.live_session_viewers; exception when duplicate_object then null; end;
end $$;

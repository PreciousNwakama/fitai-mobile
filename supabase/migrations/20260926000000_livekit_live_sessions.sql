-- LiveKit-backed creator broadcasts. Provider credentials remain in Edge Function secrets.
alter table public.live_sessions
  add column if not exists provider text not null default 'livekit',
  add column if not exists room_name text,
  add column if not exists connection_state text not null default 'preparing',
  add column if not exists recording_url text,
  add column if not exists playback_url text,
  add column if not exists failure_code text,
  add column if not exists failure_message text,
  add column if not exists last_connected_at timestamptz;

alter table public.live_sessions drop constraint if exists live_sessions_provider_check;
alter table public.live_sessions add constraint live_sessions_provider_check
  check (provider in ('livekit'));

alter table public.live_sessions drop constraint if exists live_sessions_connection_state_check;
alter table public.live_sessions add constraint live_sessions_connection_state_check
  check (connection_state in ('preparing', 'ready', 'live', 'reconnecting', 'ended', 'failed'));

create unique index if not exists live_sessions_room_name_unique_idx
  on public.live_sessions(room_name) where room_name is not null;

create index if not exists live_sessions_active_provider_idx
  on public.live_sessions(provider, status, started_at desc);

create or replace function public.is_approved_live_creator(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_creator from public.profiles where id = p_user_id), false);
$$;
revoke all on function public.is_approved_live_creator(uuid) from public;
grant execute on function public.is_approved_live_creator(uuid) to authenticated;

drop policy if exists "Hosts manage live sessions" on public.live_sessions;
create policy "Approved creators create live sessions" on public.live_sessions
  for insert to authenticated
  with check (host_id = auth.uid() and public.is_approved_live_creator(auth.uid()));
create policy "Hosts update live sessions" on public.live_sessions
  for update to authenticated
  using (host_id = auth.uid())
  with check (host_id = auth.uid());
create policy "Hosts delete live sessions" on public.live_sessions
  for delete to authenticated
  using (host_id = auth.uid());

-- Existing rows remain readable but cannot be treated as provider rooms until they have a room name.
update public.live_sessions
set connection_state = case when status = 'ended' then 'ended' else 'failed' end,
    failure_code = case when room_name is null and status <> 'ended' then 'legacy_session' else failure_code end,
    failure_message = case when room_name is null and status <> 'ended' then 'This session predates live video support.' else failure_message end
where room_name is null;

-- Legacy preview rows are no longer active broadcasts, so they cannot block a real creator room.
update public.live_sessions set status = 'ended', ended_at = coalesce(ended_at, now())
where room_name is null and status = 'live';

create unique index if not exists live_sessions_one_active_host_idx
  on public.live_sessions(host_id) where status = 'live';

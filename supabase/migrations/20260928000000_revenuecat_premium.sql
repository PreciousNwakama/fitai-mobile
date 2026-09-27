-- RevenueCat-backed Peefit Premium entitlement state and server-side access control.

alter table public.user_subscriptions drop constraint if exists user_subscriptions_status_check;
alter table public.user_subscriptions drop constraint if exists user_subscriptions_plan_check;
alter table public.user_subscriptions
  add column if not exists entitlement_id text not null default 'peefit_premium',
  add column if not exists product_id text,
  add column if not exists store text,
  add column if not exists environment text,
  add column if not exists is_active boolean not null default false,
  add column if not exists will_renew boolean not null default false,
  add column if not exists period_type text,
  add column if not exists revenuecat_app_user_id text,
  add column if not exists original_transaction_id text,
  add column if not exists last_event_id text,
  add column if not exists last_event_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

update public.user_subscriptions
set is_active = status = 'active' and (end_date is null or end_date > now()),
    entitlement_id = 'peefit_premium',
    updated_at = now();

create unique index if not exists user_subscriptions_revenuecat_user_idx
  on public.user_subscriptions(revenuecat_app_user_id)
  where revenuecat_app_user_id is not null;

create table if not exists public.revenuecat_webhook_events (
  event_id text primary key,
  event_type text not null,
  app_user_id text,
  environment text,
  payload jsonb not null,
  processed_at timestamptz,
  processing_error text
);
alter table public.revenuecat_webhook_events alter column processed_at drop not null;
alter table public.revenuecat_webhook_events alter column processed_at drop default;
alter table public.revenuecat_webhook_events add column if not exists processing_error text;
alter table public.revenuecat_webhook_events enable row level security;

create table if not exists public.premium_content_engagement (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  creator_id uuid references auth.users(id) on delete set null,
  content_type text not null check (content_type in ('post', 'live_session')),
  content_id uuid not null,
  action text not null check (action in ('view', 'join')),
  created_at timestamptz not null default now()
);
create index if not exists premium_content_engagement_creator_idx
  on public.premium_content_engagement(creator_id, created_at desc);
create unique index if not exists premium_content_engagement_once_idx
  on public.premium_content_engagement(user_id, content_type, content_id, action);
alter table public.premium_content_engagement enable row level security;
drop policy if exists "Users record own premium engagement" on public.premium_content_engagement;
create policy "Users record own premium engagement" on public.premium_content_engagement
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Users read own premium engagement" on public.premium_content_engagement;
create policy "Users read own premium engagement" on public.premium_content_engagement
  for select to authenticated using (user_id = auth.uid());

create or replace function public.has_active_peefit_premium(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select s.is_active and (s.end_date is null or s.end_date > now())
    from public.user_subscriptions s
    where s.user_id = p_user_id
      and s.entitlement_id = 'peefit_premium'
      and (p_user_id = auth.uid() or auth.role() = 'service_role')
    limit 1
  ), false);
$$;
revoke all on function public.has_active_peefit_premium(uuid) from public;
grant execute on function public.has_active_peefit_premium(uuid) to authenticated;
grant execute on function public.has_active_peefit_premium(uuid) to service_role;

alter table public.community_posts add column if not exists is_premium boolean not null default false;
create index if not exists community_posts_premium_idx on public.community_posts(is_premium, created_at desc);

drop policy if exists "Authenticated users can read community posts" on public.community_posts;
drop policy if exists "Audience can read community posts" on public.community_posts;
drop policy if exists "Premium-aware community post reads" on public.community_posts;
create policy "Premium-aware community post reads" on public.community_posts
  for select to authenticated using (
    public.can_view_content(user_id, audience_scope, 'post', id, auth.uid())
    and (user_id = auth.uid() or not is_premium or public.has_active_peefit_premium(auth.uid()))
  );

drop policy if exists "Users can manage own community posts" on public.community_posts;
create policy "Creators manage premium community posts" on public.community_posts
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (
      not is_premium
      or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_creator = true)
    )
  );

drop policy if exists "Authenticated users can read community comments" on public.community_comments;
drop policy if exists "Audience can read community comments" on public.community_comments;
drop policy if exists "Premium-aware community comment reads" on public.community_comments;
create policy "Premium-aware community comment reads" on public.community_comments
  for select to authenticated using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
        and (p.user_id = auth.uid() or not p.is_premium or public.has_active_peefit_premium(auth.uid()))
    )
  );

drop policy if exists "Authenticated users can read community likes" on public.community_likes;
drop policy if exists "Audience can read community likes" on public.community_likes;
drop policy if exists "Premium-aware community like reads" on public.community_likes;
create policy "Premium-aware community like reads" on public.community_likes
  for select to authenticated using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
        and (p.user_id = auth.uid() or not p.is_premium or public.has_active_peefit_premium(auth.uid()))
    )
  );

alter table public.live_sessions add column if not exists is_premium boolean not null default false;
create index if not exists live_sessions_premium_idx on public.live_sessions(is_premium, status, started_at desc);
drop policy if exists "Authenticated users read live sessions" on public.live_sessions;
drop policy if exists "Premium-aware live session reads" on public.live_sessions;
create policy "Premium-aware live session reads" on public.live_sessions
  for select to authenticated using (
    host_id = auth.uid()
    or (
      status in ('scheduled', 'live')
      and (not is_premium or public.has_active_peefit_premium(auth.uid()))
    )
  );

create or replace function public.join_live_session(p_session_id uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare active_count integer; premium_required boolean;
begin
  select is_premium into premium_required
  from public.live_sessions
  where id = p_session_id and status = 'live';
  if not found then raise exception 'Live session is not active'; end if;
  if premium_required and not public.has_active_peefit_premium(auth.uid()) then
    raise exception 'Peefit Premium is required';
  end if;
  insert into public.live_session_viewers(session_id, user_id, joined_at, left_at)
  values (p_session_id, auth.uid(), now(), null)
  on conflict (session_id, user_id) do update set joined_at = excluded.joined_at, left_at = null;
  select count(*) into active_count from public.live_session_viewers where session_id = p_session_id and left_at is null;
  update public.live_sessions set viewer_count = active_count, updated_at = now() where id = p_session_id;
  return active_count;
end; $$;
revoke all on function public.join_live_session(uuid) from public;
grant execute on function public.join_live_session(uuid) to authenticated;

create or replace function public.list_live_session_previews(p_limit integer default 12)
returns table (
  id uuid, host_id uuid, title text, description text, status text, poster_url text,
  viewer_count integer, started_at timestamptz, provider text, connection_state text,
  is_premium boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select s.id, s.host_id, s.title, s.description, s.status, s.poster_url,
    s.viewer_count, s.started_at, s.provider, s.connection_state, s.is_premium
  from public.live_sessions s
  where auth.uid() is not null and s.status = 'live' and s.room_name is not null
  order by s.started_at desc
  limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;
revoke all on function public.list_live_session_previews(integer) from public;
grant execute on function public.list_live_session_previews(integer) to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.user_subscriptions; exception when duplicate_object then null; end;
end $$;

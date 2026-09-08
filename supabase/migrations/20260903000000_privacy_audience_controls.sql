-- FitAI privacy and audience controls. Existing content remains public during migration;
-- newly-created content should explicitly pass an audience scope.
alter table public.profiles
  add column if not exists profile_visibility text;
update public.profiles set profile_visibility = 'public' where profile_visibility is null;
alter table public.profiles alter column profile_visibility set default 'friends';
alter table public.profiles drop constraint if exists profiles_profile_visibility_check;
alter table public.profiles add constraint profiles_profile_visibility_check
  check (profile_visibility in ('public', 'friends', 'private'));

create table if not exists public.privacy_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile_visibility text not null default 'friends' check (profile_visibility in ('public', 'friends', 'private')),
  default_post_scope text not null default 'friends' check (default_post_scope in ('everyone', 'friends', 'friends_except', 'specific_friends', 'only_me')),
  default_story_scope text not null default 'friends' check (default_story_scope in ('everyone', 'friends', 'friends_except', 'specific_friends', 'only_me')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.privacy_settings enable row level security;
drop policy if exists "Users manage own privacy settings" on public.privacy_settings;
create policy "Users manage own privacy settings" on public.privacy_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.community_posts
  add column if not exists audience_scope text not null default 'everyone',
  add column if not exists audience_exclusions jsonb not null default '[]'::jsonb,
  add column if not exists audience_allowlist jsonb not null default '[]'::jsonb;
alter table public.community_posts drop constraint if exists community_posts_audience_scope_check;
alter table public.community_posts add constraint community_posts_audience_scope_check
  check (audience_scope in ('everyone', 'friends', 'friends_except', 'specific_friends', 'only_me'));

create table if not exists public.community_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video')),
  media_url text not null,
  caption text,
  audience_scope text not null default 'friends' check (audience_scope in ('everyone', 'friends', 'friends_except', 'specific_friends', 'only_me')),
  audience_exclusions jsonb not null default '[]'::jsonb,
  audience_allowlist jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists community_stories_expiry_idx on public.community_stories(expires_at);
create index if not exists community_stories_user_created_idx on public.community_stories(user_id, created_at desc);

create table if not exists public.content_audience_members (
  content_type text not null check (content_type in ('post', 'story')),
  content_id uuid not null,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  relation_type text not null check (relation_type in ('allow', 'exclude')),
  created_at timestamptz not null default now(),
  primary key (content_type, content_id, viewer_id, relation_type)
);
create index if not exists content_audience_members_viewer_idx on public.content_audience_members(viewer_id, content_type, content_id);
alter table public.content_audience_members enable row level security;
drop policy if exists "Owners manage audience members" on public.content_audience_members;
create policy "Owners manage audience members" on public.content_audience_members
  for all using (
    (content_type = 'post' and exists (select 1 from public.community_posts p where p.id = content_id and p.user_id = auth.uid()))
    or (content_type = 'story' and exists (select 1 from public.community_stories s where s.id = content_id and s.user_id = auth.uid()))
  ) with check (
    viewer_id is not null and (
      (content_type = 'post' and exists (select 1 from public.community_posts p where p.id = content_id and p.user_id = auth.uid()))
      or (content_type = 'story' and exists (select 1 from public.community_stories s where s.id = content_id and s.user_id = auth.uid()))
    )
  );

create or replace function public.can_view_content(
  p_owner_id uuid,
  p_audience_scope text,
  p_content_type text,
  p_content_id uuid,
  p_viewer_id uuid default auth.uid()
) returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  accepted_friend boolean;
  selected boolean;
begin
  if p_viewer_id is null then return false; end if;
  if p_content_type = 'story' and exists (select 1 from community_stories s where s.id = p_content_id and s.expires_at <= now()) then return false; end if;
  if p_owner_id = p_viewer_id then return true; end if;
  if p_audience_scope = 'everyone' then return true; end if;
  accepted_friend := exists (
    select 1 from friend_requests f
    where f.status = 'accepted'
      and ((f.requester_id = p_owner_id and f.recipient_id = p_viewer_id)
        or (f.requester_id = p_viewer_id and f.recipient_id = p_owner_id))
  );
  if p_audience_scope = 'friends' then return accepted_friend; end if;
  if p_audience_scope = 'only_me' then return false; end if;
  if p_audience_scope = 'friends_except' then
    if not accepted_friend then return false; end if;
    return not exists (select 1 from content_audience_members m where m.content_type = p_content_type and m.content_id = p_content_id and m.viewer_id = p_viewer_id and m.relation_type = 'exclude');
  end if;
  if p_audience_scope = 'specific_friends' then
    selected := exists (select 1 from content_audience_members m where m.content_type = p_content_type and m.content_id = p_content_id and m.viewer_id = p_viewer_id and m.relation_type = 'allow');
    return selected;
  end if;
  return false;
end;
$$;
revoke all on function public.can_view_content(uuid, text, text, uuid, uuid) from public;
grant execute on function public.can_view_content(uuid, text, text, uuid, uuid) to authenticated;

alter table public.community_posts enable row level security;
drop policy if exists "Authenticated users can read community posts" on public.community_posts;
drop policy if exists "Audience can read community posts" on public.community_posts;
create policy "Audience can read community posts" on public.community_posts for select
  using (public.can_view_content(user_id, audience_scope, 'post', id, auth.uid()));

alter table public.community_stories enable row level security;
drop policy if exists "Audience can read community stories" on public.community_stories;
create policy "Audience can read community stories" on public.community_stories for select
  using (public.can_view_content(user_id, audience_scope, 'story', id, auth.uid()));
drop policy if exists "Users manage own community stories" on public.community_stories;
create policy "Users create own community stories" on public.community_stories for insert
  with check (auth.uid() = user_id);
create policy "Users update own community stories" on public.community_stories for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users delete own community stories" on public.community_stories for delete
  using (auth.uid() = user_id);

drop policy if exists "Authenticated users can read community comments" on public.community_comments;
create policy "Audience can read community comments" on public.community_comments for select
  using (exists (select 1 from community_posts p where p.id = post_id and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())));
drop policy if exists "Authenticated users can read community likes" on public.community_likes;
create policy "Audience can read community likes" on public.community_likes for select
  using (exists (select 1 from community_posts p where p.id = post_id and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())));

-- Only approved public profile fields are exposed. Health columns remain in profiles
-- and are protected by the existing owner-only profile policy.
create or replace function public.get_public_profile(profile_id uuid)
returns table (id uuid, full_name text, avatar_url text, handle text, bio text)
language sql
security definer
stable
set search_path = public
as $$
  select p.id, p.full_name, p.avatar_url, p.handle, p.bio
  from profiles p
  where p.id = profile_id
    and (p.id = auth.uid() or p.profile_visibility = 'public'
      or (p.profile_visibility = 'friends' and exists (
        select 1 from friend_requests f where f.status = 'accepted'
        and ((f.requester_id = p.id and f.recipient_id = auth.uid()) or (f.requester_id = auth.uid() and f.recipient_id = p.id))
      )));
$$;
revoke all on function public.get_public_profile(uuid) from public;
grant execute on function public.get_public_profile(uuid) to authenticated;

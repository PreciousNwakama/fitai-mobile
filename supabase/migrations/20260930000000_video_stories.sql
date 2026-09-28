-- Private video stories, upload tracking, and expiry metadata.

alter table public.community_stories
  add column if not exists media_size_bytes bigint,
  add column if not exists duration_ms integer,
  add column if not exists mime_type text,
  add column if not exists poster_url text;

alter table public.community_stories drop constraint if exists community_stories_media_size_check;
alter table public.community_stories add constraint community_stories_media_size_check
  check (media_size_bytes is null or media_size_bytes between 0 and 104857600);
alter table public.community_stories drop constraint if exists community_stories_video_duration_check;
alter table public.community_stories add constraint community_stories_video_duration_check
  check (media_type <> 'video' or duration_ms is null or duration_ms between 1 and 60000);
alter table public.community_stories drop constraint if exists community_stories_video_mime_check;
alter table public.community_stories add constraint community_stories_video_mime_check
  check (media_type <> 'video' or mime_type is null or mime_type in ('video/mp4', 'video/quicktime'));

create table if not exists public.community_story_uploads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  object_path text not null unique,
  status text not null default 'pending' check (status in ('pending', 'attached')),
  story_id uuid references public.community_stories(id) on delete cascade,
  created_at timestamptz not null default now(),
  attached_at timestamptz
);
create index if not exists community_story_uploads_cleanup_idx
  on public.community_story_uploads(status, created_at);
alter table public.community_story_uploads enable row level security;
drop policy if exists "Owners manage story uploads" on public.community_story_uploads;
create policy "Owners manage story uploads" on public.community_story_uploads for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

update storage.buckets
set public = false,
    file_size_limit = 104857600,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'video/mp4', 'video/quicktime']
where id = 'community-media';

drop policy if exists "Community media public read" on storage.objects;

create or replace function public.claim_expired_story_cleanup(p_limit integer default 100)
returns table (story_id uuid, object_path text)
language sql security definer set search_path = public
as $$
  with expired as (
    select s.id
    from public.community_stories s
    where s.expires_at <= now()
    order by s.expires_at
    limit least(greatest(coalesce(p_limit, 100), 1), 500)
  ), expired_assets as (
    select e.id, a.object_path
    from expired e
    left join public.community_media_assets a
      on a.content_type = 'story' and a.content_id = e.id
  )
  select id, expired_assets.object_path from expired_assets
  union all
  select null::uuid, u.object_path
  from public.community_story_uploads u
  where u.status = 'pending' and u.created_at < now() - interval '1 hour';
$$;
revoke all on function public.claim_expired_story_cleanup(integer) from public;
grant execute on function public.claim_expired_story_cleanup(integer) to service_role;


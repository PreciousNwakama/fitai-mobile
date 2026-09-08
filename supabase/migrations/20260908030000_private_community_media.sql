-- Map uploaded objects to their parent content so storage access follows the
-- same audience decision as the post or story row.
create table if not exists public.community_media_assets (
  object_path text primary key,
  bucket_id text not null default 'community-media',
  owner_id uuid not null references auth.users(id) on delete cascade,
  content_type text not null check (content_type in ('post', 'story')),
  content_id uuid not null,
  created_at timestamptz not null default now()
);

create index if not exists community_media_assets_content_idx
  on public.community_media_assets(content_type, content_id);
create index if not exists community_media_assets_owner_idx
  on public.community_media_assets(owner_id, created_at desc);

alter table public.community_media_assets enable row level security;
drop policy if exists "Owners manage community media assets" on public.community_media_assets;
create policy "Owners manage community media assets" on public.community_media_assets for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);
drop policy if exists "Audience can read community media assets" on public.community_media_assets;
create policy "Audience can read community media assets" on public.community_media_assets for select
  using (
    (content_type = 'post' and exists (
      select 1 from public.community_posts p
      where p.id = content_id
        and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
    ))
    or (content_type = 'story' and exists (
      select 1 from public.community_stories s
      where s.id = content_id
        and public.can_view_content(s.user_id, s.audience_scope, 'story', s.id, auth.uid())
    ))
  );

update storage.buckets
set public = false
where id = 'community-media';

drop policy if exists "Community media public read" on storage.objects;
drop policy if exists "Audience can read community media" on storage.objects;
create policy "Audience can read community media" on storage.objects for select
  to authenticated
  using (
    bucket_id = 'community-media'
    and exists (
      select 1 from public.community_media_assets a
      where a.bucket_id = storage.objects.bucket_id
        and a.object_path = storage.objects.name
        and (
          (a.content_type = 'post' and exists (
            select 1 from public.community_posts p
            where p.id = a.content_id
              and public.can_view_content(p.user_id, p.audience_scope, 'post', p.id, auth.uid())
          ))
          or (a.content_type = 'story' and exists (
            select 1 from public.community_stories s
            where s.id = a.content_id
              and public.can_view_content(s.user_id, s.audience_scope, 'story', s.id, auth.uid())
          ))
        )
    )
  );

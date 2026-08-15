insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'community-media',
  'community-media',
  true,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Community media public read'
  ) then
    create policy "Community media public read"
      on storage.objects for select
      using (bucket_id = 'community-media');
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users can upload own community media'
  ) then
    create policy "Users can upload own community media"
      on storage.objects for insert
      to authenticated
      with check (
        bucket_id = 'community-media'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users can update own community media'
  ) then
    create policy "Users can update own community media"
      on storage.objects for update
      to authenticated
      using (
        bucket_id = 'community-media'
        and (storage.foldername(name))[1] = auth.uid()::text
      )
      with check (
        bucket_id = 'community-media'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users can delete own community media'
  ) then
    create policy "Users can delete own community media"
      on storage.objects for delete
      to authenticated
      using (
        bucket_id = 'community-media'
        and (storage.foldername(name))[1] = auth.uid()::text
      );
  end if;
end $$;

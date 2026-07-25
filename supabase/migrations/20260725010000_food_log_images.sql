alter table public.food_logs
  add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('food_photos', 'food_photos', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can upload their own food photos" on storage.objects;
drop policy if exists "Food photos are publicly readable" on storage.objects;

create policy "Users can upload their own food photos"
  on storage.objects for insert
  with check (
    bucket_id = 'food_photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Food photos are publicly readable"
  on storage.objects for select
  using (bucket_id = 'food_photos');

update public.food_logs as food_log
set image_url = food.image_url
from public.foods as food
where food_log.food_id = food.id
  and food_log.image_url is null
  and food.image_url is not null;

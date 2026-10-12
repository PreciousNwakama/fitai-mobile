begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('channel-media','channel-media',false,104857600,array['image/jpeg','image/png','image/webp','image/heic','video/mp4']) on conflict(id) do nothing;
create or replace function public.can_read_channel_media(path text) returns boolean
language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and exists(select 1 from channel_posts p
 where ('storage://channel-media/'||path)=any(p.media_urls) and can_read_channel(p.channel_id));
$$;
revoke all on function public.can_read_channel_media(text) from public;
grant execute on function public.can_read_channel_media(text) to authenticated;
create policy "Read published channel media" on storage.objects for select to authenticated
using(bucket_id='channel-media' and public.can_read_channel_media(name));
create policy "Upload owned channel media" on storage.objects for insert to authenticated
with check(bucket_id='channel-media' and split_part(name,'/',1)=auth.uid()::text and exists(select 1 from public.channels c where c.id=split_part(name,'/',2) and c.owner_id=auth.uid()));
create policy "Inspect own channel uploads" on storage.objects for select to authenticated
using(bucket_id='channel-media' and split_part(name,'/',1)=auth.uid()::text and exists(select 1 from public.channels c where c.id=split_part(name,'/',2) and c.owner_id=auth.uid()));
create policy "Delete owned channel media" on storage.objects for delete to authenticated
using(bucket_id='channel-media' and split_part(name,'/',1)=auth.uid()::text);
create or replace function public.validate_channel_post_media() returns trigger language plpgsql security definer set search_path=public as $$
declare ref text; path text;
begin
 if cardinality(new.media_urls)>10 then raise exception 'Too many attachments'; end if;
 foreach ref in array coalesce(new.media_urls,array[]::text[]) loop
  if ref like 'storage://channel-media/%' then
   path:=substring(ref from length('storage://channel-media/')+1);
   if split_part(path,'/',1)<>new.author_id::text or split_part(path,'/',2)<>new.channel_id or
      not exists(select 1 from storage.objects where bucket_id='channel-media' and name=path) then raise exception 'Invalid attachment'; end if;
  elsif tg_op='INSERT' or new.media_urls is distinct from old.media_urls then
   raise exception 'Uploaded channel media required';
  end if;
 end loop;
 return new;
end $$;
create trigger validate_channel_post_media before insert or update on public.channel_posts for each row execute function public.validate_channel_post_media();
create or replace function public.get_channel_post_page(target text,before_time timestamptz default null,before_id text default null)
returns jsonb language sql stable security invoker set search_path=public as $$
 select jsonb_build_object('total',(select count(*) from channel_posts where channel_id=target),
 'pinned',(select to_jsonb(p) from channel_posts p where channel_id=target and pinned order by created_at desc,id desc limit 1),
 'items',coalesce((select jsonb_agg(to_jsonb(p) order by created_at desc,id desc) from
 (select * from channel_posts where channel_id=target and (before_time is null or (created_at,id)<(before_time,before_id)) order by created_at desc,id desc limit 21) p),'[]'::jsonb)) where auth.uid() is not null;
$$;
revoke all on function public.get_channel_post_page(text,timestamptz,text) from public;
grant execute on function public.get_channel_post_page(text,timestamptz,text) to authenticated;
commit;

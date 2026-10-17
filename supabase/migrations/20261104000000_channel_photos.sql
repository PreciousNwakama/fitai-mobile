-- Private channel photos; existing HTTPS images remain usable.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('channel-photos','channel-photos',false,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do nothing;

create or replace function public.can_upload_channel_photo(path text) returns boolean
language sql stable security definer set search_path=public as $$
 select auth.uid() is not null and split_part(path,'/',1)=auth.uid()::text
 and path ~ '^[0-9a-f-]{36}/[a-zA-Z0-9_-]{1,128}/[a-zA-Z0-9_-]+\.(jpg|png|webp)$'
 and not exists(select 1 from channels where id=split_part(path,'/',2) and owner_id<>auth.uid())
$$;
create or replace function public.can_read_channel_photo(path text) returns boolean
language sql stable security definer set search_path=public as $$
 select case when exists(select 1 from channels c where c.avatar_image='storage://channel-photos/'||path)
 then exists(select 1 from channels c where c.avatar_image='storage://channel-photos/'||path and can_read_channel(c.id))
 else can_upload_channel_photo(path) end
$$;
revoke all on function can_upload_channel_photo(text),can_read_channel_photo(text) from public;
grant execute on function can_upload_channel_photo(text),can_read_channel_photo(text) to authenticated;
create policy "Owners upload channel photos" on storage.objects for insert to authenticated
with check(bucket_id='channel-photos' and can_upload_channel_photo(name));
create policy "Authorized channel photo reads" on storage.objects for select to authenticated
using(bucket_id='channel-photos' and can_read_channel_photo(name));

create or replace function public.validate_channel_photo() returns trigger
language plpgsql security definer set search_path=public as $$
declare path text;
begin
 if tg_op='UPDATE' and new.avatar_image is not distinct from old.avatar_image then return new;end if;
 if coalesce(new.avatar_image,'')='' then return new;end if;
 if new.avatar_image like 'storage://channel-photos/%' then
  path:=substr(new.avatar_image,length('storage://channel-photos/')+1);
  if split_part(path,'/',1)<>new.owner_id::text or split_part(path,'/',2)<>new.id
    or not exists(select 1 from storage.objects where bucket_id='channel-photos' and name=path)
  then raise exception 'Invalid channel photo' using errcode='22023';end if;
 elsif new.avatar_image !~ '^https://' then raise exception 'Invalid channel photo' using errcode='22023';
 end if;
 return new;
end $$;
create trigger validate_channel_photo before insert or update of avatar_image on public.channels
for each row execute function public.validate_channel_photo();

create or replace function public.set_channel_photo(target text,path text default null) returns void
language plpgsql security definer set search_path=public as $$
declare c channels;
begin
 select * into c from channels where id=target for update;
 if auth.uid() is null or c.owner_id is distinct from auth.uid() then raise exception 'Owner required' using errcode='42501';end if;
 if path is not null and (not can_upload_channel_photo(path) or split_part(path,'/',2)<>target) then
  raise exception 'Invalid channel photo' using errcode='22023';end if;
 update channels set avatar_image=case when path is null then null else 'storage://channel-photos/'||path end where id=target;
end $$;
revoke all on function set_channel_photo(text,text) from public;
grant execute on function set_channel_photo(text,text) to authenticated;

create or replace function public.channel_dashboard(target text) returns jsonb language plpgsql stable security definer set search_path=public as $$
begin
 if not can_manage_channel_posts(target) then raise exception 'Manager required' using errcode='42501';end if;
 return (select jsonb_build_object('channel',jsonb_build_object('avatarImage',c.avatar_image,'id',c.id,'title',c.title,'handle',c.handle,'description',c.description,'category',c.category,'visibility',c.visibility,'requiresApproval',c.requires_approval,'commentsEnabled',c.comments_enabled,'reactionsEnabled',c.reactions_enabled),
 'isOwner',c.owner_id=auth.uid(),'members',1+(select count(*) from channel_members m where m.channel_id=c.id and m.user_id<>c.owner_id),
 'posts',(select count(*) from channel_posts where channel_id=c.id),'pending',(select count(*) from channel_join_requests where channel_id=c.id and status='pending'),
 'likes30',(select count(*) from channel_post_likes l join channel_posts p on p.id=l.post_id where p.channel_id=c.id and l.created_at>=now()-interval '30 days'),
 'comments30',(select count(*) from channel_post_comments x join channel_posts p on p.id=x.post_id where p.channel_id=c.id and x.created_at>=now()-interval '30 days')) from channels c where c.id=target);
end $$;

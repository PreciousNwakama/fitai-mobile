begin;
do $$
declare owner uuid; viewer uuid; batch uuid:=gen_random_uuid(); frame uuid:=gen_random_uuid(); path text;
begin
  select id into owner from auth.users order by created_at limit 1;
  select id into viewer from auth.users where id<>owner order by created_at limit 1;
  if viewer is null then raise exception 'Two fixture accounts required'; end if;
  path:=owner::text||'/stories/'||batch::text||'/'||frame::text||'.jpg';
  insert into community_story_uploads(id,owner_id,object_path) values(frame,owner,path);
  insert into storage.objects(bucket_id,name,owner,metadata) values('community-media',path,owner,'{"size":2048,"mimetype":"image/jpeg"}'::jsonb);
  perform set_config('photo.owner',owner::text,true);
  perform set_config('photo.viewer',viewer::text,true);
  perform set_config('photo.batch',batch::text,true);
  perform set_config('photo.frame',frame::text,true);
  perform set_config('photo.path',path,true);
  perform set_config('photo.payload',jsonb_build_object('caption','Photo fixture','audience_scope','everyone','audience_exclusions','[]'::jsonb,'audience_allowlist','[]'::jsonb,'frames',jsonb_build_array(jsonb_build_object('id',frame,'upload_id',frame,'object_path',path,'media_type','image','size_bytes',2048,'duration_ms',null,'mime_type','image/jpeg')))::text,true);
end $$;
set local role authenticated;
do $$
declare receipt jsonb;
begin
  perform set_config('request.jwt.claim.sub',current_setting('photo.viewer'),true);
  if exists(select 1 from storage.objects where name=current_setting('photo.path')) then raise exception 'Unpublished photo leaked'; end if;
  perform set_config('request.jwt.claim.sub',current_setting('photo.owner'),true);
  if not exists(select 1 from storage.objects where name=current_setting('photo.path')) then raise exception 'Pending owner photo unreadable'; end if;
  receipt:=publish_community_story_batch(current_setting('photo.batch')::uuid,current_setting('photo.payload')::jsonb);
  if not (receipt->>'published')::boolean then raise exception 'Photo unconfirmed'; end if;
  perform publish_community_story_batch(current_setting('photo.batch')::uuid,current_setting('photo.payload')::jsonb);
  if (select count(*) from community_stories where batch_id=current_setting('photo.batch')::uuid)<>1 then raise exception 'Photo retry duplicated frame'; end if;
  if not exists(select 1 from community_stories where id=current_setting('photo.frame')::uuid and media_type='image' and duration_ms is null and media_size_bytes=2048 and expires_at-created_at=interval '24 hours') then raise exception 'Photo metadata incorrect'; end if;
  perform set_config('request.jwt.claim.sub',current_setting('photo.viewer'),true);
  if not exists(select 1 from community_stories where id=current_setting('photo.frame')::uuid) then raise exception 'Recipient photo missing'; end if;
  if not exists(select 1 from storage.objects where name=current_setting('photo.path')) then raise exception 'Recipient media denied'; end if;
  begin
    perform publish_community_story_batch(current_setting('photo.batch')::uuid,current_setting('photo.payload')::jsonb);
    raise exception 'Other account published owner batch';
  exception when insufficient_privilege or unique_violation then null;
  end;
end $$;
reset role;
rollback;
select 'PASS rolled-back photo publication: pending media privacy, image metadata, 24-hour expiry, replay without duplicates, recipient reads and cross-account rejection' as result;

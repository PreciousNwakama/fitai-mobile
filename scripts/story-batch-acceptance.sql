begin;
do $$ declare owner uuid; viewer uuid; batch uuid:=gen_random_uuid(); frame_id uuid; path text; frames jsonb:='[]'::jsonb; begin
 select id into owner from auth.users order by created_at limit 1;
 select id into viewer from auth.users where id<>owner order by created_at limit 1;
 if viewer is null then raise exception 'Two accounts required'; end if;
 perform set_config('peefit.story_owner',owner::text,true);perform set_config('peefit.story_viewer',viewer::text,true);perform set_config('peefit.story_batch',batch::text,true);
 for i in 0..2 loop
  frame_id:=gen_random_uuid();path:=owner::text||'/stories/'||batch::text||'/'||frame_id::text||'.mp4';
  insert into storage.objects(bucket_id,name,owner,metadata) values('community-media',path,owner,'{"size":1024,"mimetype":"video/mp4"}'::jsonb);
  insert into community_story_uploads(id,owner_id,object_path) values(frame_id,owner,path);
  frames:=frames||jsonb_build_array(jsonb_build_object('id',frame_id,'upload_id',frame_id,'object_path',path,'media_type','video','size_bytes',1024,'duration_ms',60000,'mime_type','video/mp4'));
 end loop;
 perform set_config('peefit.story_payload',jsonb_build_object('frames',frames,'caption','One continuous story','audience_scope','specific_friends','audience_allowlist',jsonb_build_array(viewer),'audience_exclusions','[]'::jsonb)::text,true);
 perform set_config('request.jwt.claim.sub',viewer::text,true);
end $$;
set local role authenticated;
do $$ begin
 if exists(select 1 from storage.objects where name like current_setting('peefit.story_owner')||'/stories/'||current_setting('peefit.story_batch')||'/%') then raise exception 'Recipient saw unpublished media'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.story_owner'),true);
do $$ declare batch uuid:=current_setting('peefit.story_batch')::uuid; payload jsonb:=current_setting('peefit.story_payload')::jsonb; rejected uuid:=gen_random_uuid(); invalid jsonb; invalid_frames jsonb:='[]'::jsonb; frame_id uuid; path text; begin
 if (select count(*) from storage.objects where name like auth.uid()::text||'/stories/'||batch::text||'/%')<>3 then raise exception 'Owner cannot inspect pending uploads'; end if;
 for i in 0..2 loop
  frame_id:=gen_random_uuid();path:=auth.uid()::text||'/stories/'||rejected::text||'/'||frame_id::text||'.mp4';
  insert into community_story_uploads(id,owner_id,object_path) values(frame_id,auth.uid(),path);
  if i<2 then insert into storage.objects(bucket_id,name,owner,metadata) values('community-media',path,auth.uid(),'{"size":1024,"mimetype":"video/mp4"}'::jsonb); end if;
  invalid_frames:=invalid_frames||jsonb_build_array(jsonb_build_object('id',frame_id,'upload_id',frame_id,'object_path',path,'media_type','video','size_bytes',1024,'duration_ms',60000,'mime_type','video/mp4'));
 end loop;
 invalid:=jsonb_set(payload,'{frames}',invalid_frames);
 begin
  perform publish_community_story_batch(rejected,invalid);
  raise exception 'Invalid batch accepted';
 exception when raise_exception then if sqlerrm='Invalid batch accepted' then raise; end if; end;
 if exists(select 1 from community_story_batches where id=rejected) then raise exception 'Failed batch receipt survived'; end if;
 if exists(select 1 from community_stories where batch_id=rejected) then raise exception 'Failed batch left visible frame'; end if;
 if exists(select 1 from community_story_uploads where object_path like auth.uid()::text||'/stories/'||rejected::text||'/%' and status<>'pending') then raise exception 'Failed batch changed upload state'; end if;
 perform publish_community_story_batch(batch,payload);
 perform publish_community_story_batch(batch,payload);
 if (select count(*) from community_stories where batch_id=batch)<>3 then raise exception 'Replay duplicated frames'; end if;
 if (select count(distinct expires_at) from community_stories where batch_id=batch)<>1 then raise exception 'Expiry differs'; end if;
 if exists(select 1 from community_stories where batch_id=batch and (expires_at-(select created_at from community_story_batches where id=batch)<>interval '24 hours' or caption<>'One continuous story' or audience_scope<>'specific_friends')) then raise exception 'Caption/audience/expiry lost'; end if;
 if (select jsonb_agg(id order by frame_index) from community_stories where batch_id=batch)<>(select jsonb_agg(value->'id') from jsonb_array_elements(payload->'frames')) then raise exception 'Frame order changed'; end if;
 if (select jsonb_agg(id order by created_at) from community_stories where batch_id=batch)<>(select jsonb_agg(value->'id') from jsonb_array_elements(payload->'frames')) then raise exception 'Legacy chronological order changed'; end if;
 if (select count(*) from community_story_uploads where object_path like auth.uid()::text||'/stories/'||batch::text||'/%' and status='attached')<>3 then raise exception 'Uploads not attached atomically'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.story_viewer'),true);
do $$ begin
 if (select count(*) from community_stories where batch_id=current_setting('peefit.story_batch')::uuid)<>3 then raise exception 'Allowed recipient cannot see all frames'; end if;
 if (select count(*) from storage.objects where name like current_setting('peefit.story_owner')||'/stories/'||current_setting('peefit.story_batch')||'/%')<>3 then raise exception 'Recipient cannot read media'; end if;
 if exists(select 1 from community_story_batches where id=current_setting('peefit.story_batch')::uuid) then raise exception 'Private receipt leaked'; end if;
 begin
  perform publish_community_story_batch(current_setting('peefit.story_batch')::uuid,current_setting('peefit.story_payload')::jsonb);
  raise exception 'Other account replay accepted';
 exception when others then if sqlerrm='Other account replay accepted' then raise; end if; end;
end $$;
reset role;
update community_stories set expires_at=now()-interval '1 second' where batch_id=current_setting('peefit.story_batch')::uuid;
set local role authenticated;
do $$ begin
 if exists(select 1 from community_stories where batch_id=current_setting('peefit.story_batch')::uuid) then raise exception 'Expired frames visible'; end if;
 if exists(select 1 from storage.objects where name like current_setting('peefit.story_owner')||'/stories/'||current_setting('peefit.story_batch')||'/%') then raise exception 'Expired media visible'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.story_owner'),true);
do $$ begin
 if exists(select 1 from community_stories where batch_id=current_setting('peefit.story_batch')::uuid) then raise exception 'Owner can view expired story'; end if;
 if exists(select 1 from storage.objects where name like current_setting('peefit.story_owner')||'/stories/'||current_setting('peefit.story_batch')||'/%') then raise exception 'Owner can view expired media'; end if;
 perform publish_community_story_batch(current_setting('peefit.story_batch')::uuid,current_setting('peefit.story_payload')::jsonb);
 if exists(select 1 from community_stories where batch_id=current_setting('peefit.story_batch')::uuid) then raise exception 'Expired batch resurrected'; end if;
end $$;
select 'PASS: pending owner-only media, atomic three-frame publish, stable replay/order, same caption/audience/24h expiry, allowed recipient access, cross-account rejection and owner/recipient expiry enforcement; fixtures rolled back; physical media encoding not tested' result;
reset role;
rollback;

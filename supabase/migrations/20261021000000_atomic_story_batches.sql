create table public.community_story_batches (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
alter table public.community_story_batches enable row level security;
create policy "Owners read story batch receipts" on public.community_story_batches for select to authenticated using (auth.uid() = user_id);
create policy "Owners publish story batches" on public.community_story_batches for insert to authenticated with check (auth.uid() = user_id);
alter table public.community_stories add column batch_id uuid references public.community_story_batches(id) on delete cascade, add column frame_index integer;
alter table public.community_stories add constraint story_batch_position check ((batch_id is null and frame_index is null) or (batch_id is not null and frame_index is not null and frame_index >= 0));
create unique index community_story_batch_frame_idx on public.community_stories(batch_id,frame_index) where batch_id is not null;

-- Retry may inspect an uploaded but not yet published object. Other viewers
-- still require a published parent story and its existing audience/expiry rule.
create policy "Owners inspect pending story media" on storage.objects for select to authenticated using (
  bucket_id='community-media' and (storage.foldername(name))[1]=auth.uid()::text
  and exists(select 1 from public.community_story_uploads u where u.owner_id=auth.uid() and u.object_path=objects.name and u.status='pending')
  and not exists(select 1 from public.community_media_assets a where a.bucket_id=objects.bucket_id and a.object_path=objects.name)
);

create or replace function public.publish_community_story_batch(p_batch_id uuid, p_payload jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare owner uuid := auth.uid(); saved public.community_story_batches; frames jsonb := p_payload->'frames'; frame jsonb; position integer := 0;
  scope text := p_payload->>'audience_scope'; selected jsonb; frame_id uuid; object_path text;
begin
  if owner is null or p_batch_id is null then raise exception 'Sign in to publish stories'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text || p_batch_id::text,0));
  select * into saved from public.community_story_batches where id=p_batch_id;
  if found then
    if saved.user_id<>owner or saved.payload is distinct from p_payload then raise exception 'Story batch conflicts with its saved publication'; end if;
    return jsonb_build_object('batch_id',p_batch_id,'published',true,'expires_at',saved.expires_at);
  end if;
  if jsonb_typeof(frames) is distinct from 'array' or jsonb_array_length(frames)<1 then raise exception 'Story frames are required'; end if;
  if scope is null or scope not in ('everyone','friends','friends_except','specific_friends','only_me') then raise exception 'Invalid story audience'; end if;
  if jsonb_typeof(coalesce(p_payload->'audience_exclusions','[]'::jsonb))<>'array' or jsonb_typeof(coalesce(p_payload->'audience_allowlist','[]'::jsonb))<>'array' then raise exception 'Invalid story viewers'; end if;
  insert into public.community_story_batches(id,user_id,payload) values(p_batch_id,owner,p_payload) returning * into saved;
  for frame in select value from jsonb_array_elements(frames) loop
    frame_id := (frame->>'id')::uuid;
    object_path := frame->>'object_path';
    if object_path is null or object_path not like owner::text || '/stories/' || p_batch_id::text || '/%' or object_path like '%..%' then raise exception 'Invalid story media owner'; end if;
    if not exists(select 1 from storage.objects where bucket_id='community-media' and name=object_path) then raise exception 'Story upload not found'; end if;
    if (frame->>'size_bytes')::bigint is null or (frame->>'size_bytes')::bigint not between 1 and 104857600 then raise exception 'Invalid story file size'; end if;
    if frame->>'media_type' is null or frame->>'media_type' not in ('image','video') then raise exception 'Invalid story media type'; end if;
    if frame->>'media_type'='video' and ((frame->>'duration_ms')::integer is null or (frame->>'duration_ms')::integer not between 1 and 60000 or frame->>'mime_type' is distinct from 'video/mp4') then raise exception 'Invalid story video'; end if;
    if not exists(select 1 from public.community_story_uploads u where u.id=(frame->>'upload_id')::uuid and u.owner_id=owner and u.object_path=frame->>'object_path' and u.status='pending') then raise exception 'Story upload tracking missing'; end if;
    insert into public.community_stories(id,user_id,media_type,media_url,caption,created_at,expires_at,audience_scope,audience_exclusions,audience_allowlist,media_size_bytes,duration_ms,mime_type,batch_id,frame_index)
    values(frame_id,owner,frame->>'media_type','storage://community-media/'||object_path,nullif(p_payload->>'caption',''),saved.created_at+position*interval '1 microsecond',saved.expires_at,scope,
      coalesce(p_payload->'audience_exclusions','[]'::jsonb),coalesce(p_payload->'audience_allowlist','[]'::jsonb),(frame->>'size_bytes')::bigint,(frame->>'duration_ms')::integer,frame->>'mime_type',p_batch_id,position);
    selected := case when scope='friends_except' then p_payload->'audience_exclusions' when scope='specific_friends' then p_payload->'audience_allowlist' else '[]'::jsonb end;
    insert into public.content_audience_members(content_type,content_id,viewer_id,relation_type)
      select 'story',frame_id,value::uuid,case when scope='friends_except' then 'exclude' else 'allow' end from jsonb_array_elements_text(coalesce(selected,'[]'::jsonb)) value;
    insert into public.community_media_assets(object_path,bucket_id,owner_id,content_type,content_id) values(object_path,'community-media',owner,'story',frame_id);
    update public.community_story_uploads set status='attached',story_id=frame_id,attached_at=now() where id=(frame->>'upload_id')::uuid and owner_id=owner;
    position := position + 1;
  end loop;
  return jsonb_build_object('batch_id',p_batch_id,'published',true,'expires_at',saved.expires_at);
end;
$$;
revoke all on function public.publish_community_story_batch(uuid,jsonb) from public;
grant execute on function public.publish_community_story_batch(uuid,jsonb) to authenticated;

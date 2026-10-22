-- JSON null from existing APKs must become SQL NULL without weakening location validation.
-- Publish the row, private-media mappings and audience members in one transaction.
-- Invoker security preserves the existing table RLS and creator checks.
create or replace function public.publish_community_post(p_post jsonb)
returns uuid language plpgsql security invoker set search_path = public
as $$
declare
  owner uuid := auth.uid();
  post_id uuid := coalesce((p_post->>'id')::uuid, gen_random_uuid());
  existing_owner uuid;
  media jsonb := coalesce(p_post->'media_urls', '[]'::jsonb);
  reference text;
  object_path text;
  audience text := coalesce(p_post->>'audience_scope', 'friends');
  selected jsonb;
begin
  if owner is null then raise exception 'Sign in to publish a post'; end if;
  perform pg_advisory_xact_lock(hashtextextended(post_id::text,0));
  select user_id into existing_owner from public.community_posts where id=post_id;
  if found then
    if existing_owner <> owner then raise exception 'Invalid publication owner'; end if;
    return post_id;
  end if;
  if jsonb_typeof(media) <> 'array' or jsonb_array_length(media) > 10 then
    raise exception 'Choose up to 10 photos or videos';
  end if;
  if exists (select 1 from jsonb_array_elements(media) value where jsonb_typeof(value) <> 'string') then
    raise exception 'Invalid media reference';
  end if;
  for reference in select jsonb_array_elements_text(media) loop
    if reference not like 'storage://community-media/' || owner::text || '/%'
      or reference like '%..%' then raise exception 'Invalid media owner'; end if;
  end loop;
  insert into public.community_posts(id,user_id,content,media_urls,category,post_type,location,audience_scope,audience_exclusions,audience_allowlist,is_premium)
  values(post_id,owner,p_post->>'content',media,p_post->>'category',p_post->>'post_type',nullif(p_post->'location','null'::jsonb),audience,
    coalesce(p_post->'audience_exclusions','[]'::jsonb),coalesce(p_post->'audience_allowlist','[]'::jsonb),coalesce((p_post->>'is_premium')::boolean,false))
  returning id into post_id;
  for reference in select distinct jsonb_array_elements_text(media) loop
    object_path := substring(reference from length('storage://community-media/') + 1);
    insert into public.community_media_assets(object_path,bucket_id,owner_id,content_type,content_id)
    values(object_path,'community-media',owner,'post',post_id);
    if not exists (select 1 from storage.objects o where o.bucket_id='community-media' and o.name=object_path) then
      raise exception 'Uploaded media was not found';
    end if;
  end loop;
  selected := case when audience = 'friends_except' then p_post->'audience_exclusions'
    when audience = 'specific_friends' then p_post->'audience_allowlist' else '[]'::jsonb end;
  insert into public.content_audience_members(content_type,content_id,viewer_id,relation_type)
    select 'post',post_id,value::uuid,case when audience='friends_except' then 'exclude' else 'allow' end
    from jsonb_array_elements_text(coalesce(selected,'[]'::jsonb)) value on conflict do nothing;
  return post_id;
end;
$$;
revoke all on function public.publish_community_post(jsonb) from public;
grant execute on function public.publish_community_post(jsonb) to authenticated;

begin;
do $$
declare owner uuid; suffix text := gen_random_uuid()::text;
begin
  select id into owner from auth.users limit 1;
  if owner is null then raise exception 'An account is required for acceptance fixtures'; end if;
  perform set_config('request.jwt.claim.sub',owner::text,true);
  perform set_config('peefit.fixture_suffix',suffix,true);
  for i in 1..20 loop
    insert into storage.objects(bucket_id,name,owner)
    values('community-media',owner::text || '/acceptance-' || suffix || '-' || i || '.jpg',owner);
  end loop;
end $$;
set local role authenticated;
do $$
declare refs jsonb; published_id uuid; before_count int; after_count int; rejected boolean;
begin
  select jsonb_agg('storage://community-media/' || auth.uid()::text || '/acceptance-' || current_setting('peefit.fixture_suffix') || '-' || i || '.jpg' order by i)
    into refs from generate_series(1,10) i;
  published_id := public.publish_community_post(jsonb_build_object('content','acceptance only','media_urls',refs,'location',null,'audience_scope','only_me','category','general','post_type','general'));
  if not exists(select 1 from community_posts where id=published_id and location is null and user_id=auth.uid() and content='acceptance only' and audience_scope='only_me') then raise exception 'JSON null, owner, description or audience incorrect'; end if;
  if (select jsonb_array_length(media_urls) from community_posts where community_posts.id=published_id) <> 10 then raise exception 'Carousel was truncated'; end if;
  if (select count(*) from community_media_assets where content_id=published_id) <> 10 then raise exception 'Media mappings incomplete'; end if;
  if (select media_urls->>9 from community_posts where id=published_id) <> 'storage://community-media/' || auth.uid()::text || '/acceptance-' || current_setting('peefit.fixture_suffix') || '-10.jpg' then raise exception 'Media order lost'; end if;
  if (select count(*) from storage.objects where bucket_id='community-media' and name like auth.uid()::text || '/acceptance-' || current_setting('peefit.fixture_suffix') || '%') <> 10 then raise exception 'Owner cannot read published media'; end if;
  select jsonb_agg('storage://community-media/' || auth.uid()::text || '/acceptance-' || current_setting('peefit.fixture_suffix') || '-' || i || '.jpg' order by i)
    into refs from generate_series(11,20) i;
  published_id := public.publish_community_post(jsonb_build_object('content','with location','media_urls',refs,'location',jsonb_build_object('latitude',31.37,'longitude',121.05),'audience_scope','only_me','category','general','post_type','general'));
  if not exists(select 1 from community_posts where id=published_id and location->>'latitude'='31.37' and jsonb_array_length(media_urls)=10) then raise exception 'Valid location album rejected'; end if;
  published_id := public.publish_community_post(jsonb_build_object('content','omitted location','audience_scope','only_me','category','general','post_type','general'));
  if not exists(select 1 from community_posts where id=published_id and location is null) then raise exception 'Omitted location changed'; end if;
  select count(*) into before_count from community_posts;
  rejected := false;
  begin
    perform public.publish_community_post(jsonb_build_object('content','invalid location','location',jsonb_build_object('latitude',91,'longitude',121),'category','general','post_type','general'));
  exception when check_violation then rejected:=true; end;
  if not rejected then raise exception 'Invalid location accepted'; end if;
  rejected := false;
  begin
    perform public.publish_community_post(jsonb_build_object('content','invalid','media_urls',refs || jsonb_build_array('storage://community-media/' || auth.uid()::text || '/11.jpg')));
  exception when others then rejected := true; end;
  if not rejected then raise exception 'Eleven attachments accepted'; end if;
  rejected := false;
  begin
    perform public.publish_community_post(jsonb_build_object('content','invalid','media_urls',jsonb_build_array('storage://community-media/00000000-0000-0000-0000-000000000000/foreign.jpg')));
  exception when others then rejected := true; end;
  if not rejected then raise exception 'Foreign media accepted'; end if;
  rejected := false;
  begin
    perform public.publish_community_post(jsonb_build_object('content','invalid','media_urls',jsonb_build_array('storage://community-media/' || auth.uid()::text || '/missing-acceptance.jpg')));
  exception when others then rejected := true; end;
  if not rejected then raise exception 'Missing file accepted'; end if;
  select count(*) into after_count from community_posts;
  if before_count <> after_count then raise exception 'A rejected publication left a text-only post'; end if;
end $$;
select 'PASS: explicit JSON null and omitted location normalize to SQL NULL; ten-photo albums preserve order/owner/description/audience; valid coordinates accepted, invalid location and incomplete publication rejected atomically; fixtures rolled back' result;
reset role;
rollback;

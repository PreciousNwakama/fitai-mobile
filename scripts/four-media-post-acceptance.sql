begin;
do $$
declare owner uuid; recipient uuid; suffix text := gen_random_uuid()::text;
begin
 select id into owner from auth.users order by created_at limit 1;
 select id into recipient from auth.users where id<>owner order by created_at limit 1;
 if recipient is null then raise exception 'Two accounts required'; end if;
 perform set_config('peefit.four_owner',owner::text,true);
 perform set_config('peefit.four_recipient',recipient::text,true);
 perform set_config('peefit.four_suffix',suffix,true);
 perform set_config('request.jwt.claim.sub',owner::text,true);
 for i in 1..8 loop
  insert into storage.objects(bucket_id,name,owner) values ('community-media',owner::text||'/four-'||suffix||'-'||i||case when i in (1,8) then '.mp4' else '.jpg' end,owner);
 end loop;
end $$;
set local role authenticated;
do $$
declare refs jsonb; published uuid; before_count int; video_index int;
begin
 for batch in 0..1 loop
  select jsonb_agg('storage://community-media/'||auth.uid()::text||'/four-'||current_setting('peefit.four_suffix')||'-'||i||case when i in (1,8) then '.mp4' else '.jpg' end order by i) into refs from generate_series(batch*4+1,batch*4+4)i;
  published := publish_community_post(jsonb_build_object('content','four media '||current_setting('peefit.four_suffix'),'media_urls',refs,'location',null,'audience_scope','everyone','category','general','post_type','general'));
  video_index := case when batch=0 then 0 else 3 end;
  if not exists(select 1 from community_posts where id=published and jsonb_array_length(media_urls)=4 and media_urls=refs and media_urls->>video_index like '%.mp4') then raise exception 'Four media order lost'; end if;
 end loop;
 select count(*) into before_count from community_posts;
 begin
  perform publish_community_post(jsonb_build_object('content','must not publish incomplete','media_urls',jsonb_build_array('storage://community-media/'||auth.uid()::text||'/missing.mp4'),'location',null,'audience_scope','everyone','category','general','post_type','general'));
  raise exception 'Missing media accepted';
 exception when raise_exception then if sqlerrm='Missing media accepted' then raise; end if; end;
 if (select count(*) from community_posts)<>before_count then raise exception 'Partial publication survived failure'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.four_recipient'),true);
do $$ begin
 if (select count(*) from community_posts where content='four media '||current_setting('peefit.four_suffix') and jsonb_array_length(media_urls)=4)<>2 then raise exception 'Recipient cannot reload both posts'; end if;
 if (select count(*) from storage.objects where bucket_id='community-media' and name like current_setting('peefit.four_owner')||'/four-'||current_setting('peefit.four_suffix')||'%')<>8 then raise exception 'Recipient cannot access every attachment'; end if;
end $$;
select 'PASS: authenticated four-file video-first/image-first posts, complete ordered media, recipient post/storage authorization and atomic missing-file rejection; fixtures rolled back; no physical media encoding/playback tested' result;
reset role;
rollback;

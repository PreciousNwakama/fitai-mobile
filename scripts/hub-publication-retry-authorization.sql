begin;
do $$
declare owner uuid; recipient uuid; suffix text:=gen_random_uuid()::text;
begin
 select id into owner from auth.users order by created_at limit 1;
 select id into recipient from auth.users where id<>owner order by created_at limit 1;
 if recipient is null then raise exception 'Two accounts required';end if;
 perform set_config('peefit.mixed_owner',owner::text,true);perform set_config('peefit.mixed_recipient',recipient::text,true);
 perform set_config('peefit.mixed_suffix',suffix,true);perform set_config('request.jwt.claim.sub',owner::text,true);
 for i in 1..3 loop
  insert into storage.objects(bucket_id,name,owner)values('community-media',owner::text||'/mixed-'||suffix||'-'||i||case when i=3 then '.mp4' else '.jpg' end,owner);
 end loop;
end $$;
set local role authenticated;
do $$
declare refs jsonb; published uuid; before_count int;
begin
 select jsonb_agg('storage://community-media/'||auth.uid()::text||'/mixed-'||current_setting('peefit.mixed_suffix')||'-'||i||case when i=3 then '.mp4' else '.jpg' end order by i)into refs from generate_series(1,3)i;
 published:=publish_community_post(jsonb_build_object('id',current_setting('peefit.mixed_suffix'),'content','two photos and full video','media_urls',refs,'location',null,'audience_scope','everyone','category','general','post_type','general'));
 perform set_config('peefit.mixed_post',published::text,true);
 if published<>publish_community_post(jsonb_build_object('id',published,'content','retry must not replace original')) then raise exception 'Retry duplicated post'; end if;
 if not exists(select 1 from community_posts where id=published and jsonb_array_length(media_urls)=3 and media_urls->>2 like '%.mp4' and content='two photos and full video')then raise exception 'Mixed post truncated or reordered';end if;
 select count(*) into before_count from community_posts;
 begin
  perform publish_community_post(jsonb_build_object('content','must not publish without video','media_urls',jsonb_build_array('storage://community-media/'||auth.uid()::text||'/missing-video.mp4'),'location',null,'audience_scope','everyone','category','general','post_type','general'));
  raise exception 'Missing video accepted';
 exception when raise_exception then if sqlerrm='Missing video accepted' then raise;end if;end;
 if (select count(*) from community_posts)<>before_count then raise exception 'Failure left partial post';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.mixed_recipient'),true);
do $$ begin
 begin
  perform publish_community_post(jsonb_build_object('id',current_setting('peefit.mixed_post'),'content','forged retry'));
  raise exception 'Forged retry accepted';
 exception when others then if sqlerrm='Forged retry accepted' then raise;end if;end;
 if not exists(select 1 from community_posts where id=current_setting('peefit.mixed_post')::uuid and jsonb_array_length(media_urls)=3)then raise exception 'Recipient cannot read complete post';end if;
 if (select count(*) from storage.objects where bucket_id='community-media' and name like current_setting('peefit.mixed_owner')||'/mixed-'||current_setting('peefit.mixed_suffix')||'%')<>3 then raise exception 'Recipient cannot renew all media';end if;
end $$;
select 'PASS: authenticated two-photo/one-video publication preserves order, caption, full metadata and recipient storage access; missing-video publication rejected atomically; fixture rows rolled back (not a physical codec/playback test)' result;
reset role;
rollback;

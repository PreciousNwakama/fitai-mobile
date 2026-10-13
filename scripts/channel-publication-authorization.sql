begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); n uuid:=gen_random_uuid(); template uuid; channel text:=gen_random_uuid()::text;
begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select x,x||'@fixture.invalid','{}' from unnest(array[a,b,m,n]) x;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select x,'Channel fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,b,m,n]) x where p.id=template on conflict(id) do nothing;
 insert into channels(id,owner_id,title,handle,visibility) values(channel,a,'Fixture',channel,'private');
 insert into channel_members(channel_id,user_id) values(channel,b),(channel,m);
 perform set_config('fixture.owner',a::text,true);perform set_config('fixture.member',b::text,true);perform set_config('fixture.futuremoderator',m::text,true);perform set_config('fixture.nonmember',n::text,true);perform set_config('fixture.channel',channel,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('fixture.owner')::uuid; b uuid:=current_setting('fixture.member')::uuid; m uuid:=current_setting('fixture.futuremoderator')::uuid; n uuid:=current_setting('fixture.nonmember')::uuid; c text:=current_setting('fixture.channel'); actor uuid; path text; payload jsonb; seen text[]:='{}'; item jsonb; tm timestamptz; boundary text;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 path:=a||'/'||c||'/post/photo.jpg';
 insert into storage.objects(bucket_id,name) values('channel-media',path);
 insert into channel_posts(id,channel_id,author_id,content,media_urls,pinned) values('photo-'||c,c,a,'Fixture',array['storage://channel-media/'||path],true);
 insert into channel_posts(id,channel_id,author_id,content,created_at) select i||'-'||c,c,a,'Fixture','2099-01-01' from generate_series(1,45)i;
 for page in 1..4 loop
  payload:=get_channel_post_page(c,tm,boundary);
  if (payload->>'total')::int<>46 then raise exception 'Pinned omitted from total';end if;
  for item in select value from jsonb_array_elements(payload->'items') with ordinality where ordinality<=20 loop
   if item->>'id'=any(seen) then raise exception 'Duplicate page';end if;seen:=array_append(seen,item->>'id');
  end loop;
  if jsonb_array_length(payload->'items')<=20 then exit;end if;
  item:=(payload->'items')->19;tm:=(item->>'created_at')::timestamptz;boundary:=item->>'id';
 end loop;
 if cardinality(seen)<>46 then raise exception 'Missing older page';end if;
 begin insert into channel_posts(id,channel_id,author_id,content,media_urls) values('bad-'||c,c,a,'Fixture',array['file:///phone.jpg']);raise exception 'Local URI accepted';exception when raise_exception then if sqlerrm='Local URI accepted' then raise;end if;end;
 foreach actor in array array[b,m] loop
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if not exists(select 1 from storage.objects where bucket_id='channel-media' and name=path) then raise exception 'Member media inaccessible';end if;
  begin insert into channel_posts(id,channel_id,author_id,content) values(actor::text,c,actor,'Unauthorized');raise exception 'Unauthorized publication';exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claim.sub',n::text,true);
 if exists(select 1 from channel_posts where channel_id=c) or exists(select 1 from storage.objects where bucket_id='channel-media' and name=path) then raise exception 'Private media leaked';end if;
end $$;
rollback;
select 'PASS channel publication: real stored references, pinned-inclusive pagination, member media access, nonmember rejection; moderator publication covered by the management fixture' as result;

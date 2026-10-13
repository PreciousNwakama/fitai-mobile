-- All identities, content, storage objects and mutations are rolled back.
begin;
do $$
declare a uuid:=gen_random_uuid();m uuid:=gen_random_uuid();b uuid:=gen_random_uuid();n uuid:=gen_random_uuid();template uuid;c text:=gen_random_uuid()::text;p text:=gen_random_uuid()::text;r uuid:=gen_random_uuid();x uuid;
begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select z,z||'@fixture.invalid','{}' from unnest(array[a,m,b,n]) z;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select z,'Management fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,m,b,n]) z where p.id=template on conflict(id) do nothing;
 update profiles set full_name='Management fixture',handle='fixture'||replace(id::text,'-','') where id=any(array[a,m,b,n]);
 insert into channels(id,owner_id,title,handle,visibility,requires_approval) values(c,a,'Fixture',c,'private',true);
 insert into channel_members(channel_id,user_id,role) values(c,m,'moderator'),(c,b,'member'),(c,a,'member');
 insert into channel_posts(id,channel_id,author_id,content,pinned) values(p,c,a,'Fixture',true);
 insert into channel_post_likes(post_id,user_id,created_at) values(p,a,now()),(p,b,now()-interval '31 days');
 insert into channel_post_comments(post_id,user_id,text,created_at) values(p,b,'Recent',now()),(p,b,'Old',now()-interval '31 days');
 insert into channel_join_requests(id,channel_id,user_id,reason) values(r,c,n,'Fixture request');
 for i in 1..65 loop
  x:=gen_random_uuid();insert into auth.users(id,email,raw_user_meta_data) values(x,x||'@fixture.invalid','{}');
  insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal) select x,'Fixture '||i,p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p where p.id=template on conflict(id) do nothing;
  update profiles set full_name='Fixture '||i where id=x;
  insert into channel_members(channel_id,user_id)values(c,x);
  insert into channel_join_requests(channel_id,user_id,reason,created_at)values(c,x,'Fixture paging',now()-interval '1 hour');
 end loop;
 perform set_config('cm.a',a::text,true);perform set_config('cm.m',m::text,true);perform set_config('cm.b',b::text,true);perform set_config('cm.n',n::text,true);perform set_config('cm.c',c,true);perform set_config('cm.p',p,true);perform set_config('cm.r',r::text,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('cm.a')::uuid;m uuid:=current_setting('cm.m')::uuid;b uuid:=current_setting('cm.b')::uuid;n uuid:=current_setting('cm.n')::uuid;c text:=current_setting('cm.c');p text:=current_setting('cm.p');r uuid:=current_setting('cm.r')::uuid;actor uuid;d jsonb;page jsonb;item jsonb;cursor jsonb;seen uuid[]:='{}';path text;rows int;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 d:=channel_dashboard(c);if (d->>'members')::int<>68 or (d->>'posts')::int<>1 or (d->>'pending')::int<>66 or (d->>'likes30')::int<>1 or (d->>'comments30')::int<>1 then raise exception 'Incorrect dashboard totals %',d;end if;
 if (select member_count from channels where id=c)<>68 or (select post_count from channels where id=c)<>1 then raise exception 'Stored totals incorrect';end if;
 for i in 1..4 loop
  page:=channel_member_page(c,'',(cursor->>'rank')::int,cursor->>'sortName',(cursor->>'userId')::uuid);
  if i=1 and page->0->>'role'<>'owner' then raise exception 'Owner not first';end if;
  if i=1 and page->1->>'role'<>'moderator' then raise exception 'Moderator not second';end if;
  for item in select value from jsonb_array_elements(page)with ordinality where ordinality<=30 loop
   if (item->>'userId')::uuid=any(seen)then raise exception 'Duplicate member';end if;seen:=array_append(seen,(item->>'userId')::uuid);
  end loop;
  if jsonb_array_length(page)<=30 then exit;end if;cursor:=page->29;
 end loop;
 if cardinality(seen)<>68 then raise exception 'Missing member page';end if;
 page:=channel_member_page(c,'fixture'||replace(b::text,'-',''));if jsonb_array_length(page)<>1 or page->0->>'userId'<>b::text then raise exception 'Handle lookup failed';end if;
 cursor:=null;seen:='{}';
 for i in 1..4 loop
  page:=channel_request_page(c,(cursor->>'created_at')::timestamptz,(cursor->>'id')::uuid);
  for item in select value from jsonb_array_elements(page)with ordinality where ordinality<=30 loop
   if (item->>'id')::uuid=any(seen)then raise exception 'Duplicate request';end if;seen:=array_append(seen,(item->>'id')::uuid);
  end loop;
  if jsonb_array_length(page)<=30 then exit;end if;cursor:=page->29;
 end loop;
 if cardinality(seen)<>66 then raise exception 'Missing request page';end if;
 begin perform review_channel_request(c,gen_random_uuid(),true);raise exception 'Unknown request approved';exception when invalid_parameter_value then null;end;
 perform update_channel_information(c,'{"title":"Updated","handle":"updated.fixture","category":"Nutrition","commentsEnabled":true,"reactionsEnabled":true}'::jsonb);
 if (channel_dashboard(c)->'channel'->>'title')<>'Updated' then raise exception 'Editing failed';end if;
 begin perform update_channel_information(c,'{"owner_id":"forged"}');raise exception 'Owner field accepted';exception when invalid_parameter_value then null;end;
 begin perform update_channel_information(c,'{"title":""}');raise exception 'Invalid title accepted';exception when invalid_parameter_value then null;end;
 foreach actor in array array[m,b,n]loop
  perform set_config('request.jwt.claim.sub',actor::text,true);
  begin perform update_channel_information(c,'{"title":"Forged"}');raise exception 'Nonowner edited settings';exception when insufficient_privilege then null;end;
  begin perform set_channel_moderator(c,b,true);raise exception 'Nonowner changed roles';exception when insufficient_privilege then null;end;
  update channels set title='Direct forged' where id=c;get diagnostics rows=row_count;if rows<>0 then raise exception 'Direct settings mutation';end if;
  if actor<>m then
   begin perform channel_dashboard(c);raise exception 'Nonmanager dashboard leak';exception when insufficient_privilege then null;end;
   begin perform channel_member_page(c);raise exception 'Nonmanager directory leak';exception when insufficient_privilege then null;end;
   begin perform channel_request_page(c);raise exception 'Nonmanager requests leak';exception when insufficient_privilege then null;end;
   begin perform review_channel_request(c,r,true);raise exception 'Nonmanager approved';exception when insufficient_privilege then null;end;
   begin insert into channel_posts(id,channel_id,author_id,content)values(actor::text,c,actor,'Denied');raise exception 'Nonmanager published';exception when insufficient_privilege then null;end;
  end if;
 end loop;
 perform set_config('request.jwt.claim.sub',m::text,true);
 if jsonb_array_length(channel_request_page(c))<>31 then raise exception 'Moderator request read failed';end if;
 path:=m||'/'||c||'/moderator/photo.jpg';insert into storage.objects(bucket_id,name)values('channel-media',path);
 insert into channel_posts(id,channel_id,author_id,content,media_urls)values('mod-'||c,c,m,'Moderator',array['storage://channel-media/'||path]);
 begin insert into storage.objects(bucket_id,name)values('channel-media',a||'/'||c||'/forged.jpg');raise exception 'Cross-author media accepted';exception when insufficient_privilege then null;end;
 begin insert into channel_posts(id,channel_id,author_id,content,likes_count)values('forge-'||c,c,m,'Forged',99);raise exception 'Forged count accepted';exception when insufficient_privilege then null;end;
 begin insert into channel_posts(id,channel_id,author_id,content)values('forgeauthor-'||c,c,a,'Forged');raise exception 'Forged author accepted';exception when insufficient_privilege then null;end;
 if review_channel_request(c,r,true)<>'approved' or review_channel_request(c,r,true)<>'approved' or review_channel_request(c,r,false)<>'approved' then raise exception 'Approval idempotency failed';end if;
 if (channel_dashboard(c)->>'members')::int<>69 or (channel_dashboard(c)->>'posts')::int<>2 or (channel_dashboard(c)->>'pending')::int<>65 then raise exception 'Approval totals failed';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if review_channel_request(c,(cursor->>'id')::uuid,false)<>'rejected' then raise exception 'Request rejection failed';end if;
 if (channel_dashboard(c)->>'pending')::int<>64 then raise exception 'Rejection count failed';end if;
 perform set_channel_moderator(c,b,true);perform set_channel_moderator(c,b,true);
 begin perform set_channel_moderator(c,a,false);raise exception 'Owner demoted';exception when invalid_parameter_value then null;end;
 perform set_channel_moderator(c,m,false);
 perform set_config('request.jwt.claim.sub',m::text,true);
 begin perform channel_dashboard(c);raise exception 'Demoted manager access';exception when insufficient_privilege then null;end;
 begin insert into storage.objects(bucket_id,name)values('channel-media',m||'/'||c||'/demoted.jpg');raise exception 'Demoted upload accepted';exception when insufficient_privilege then null;end;
 begin insert into channel_posts(id,channel_id,author_id,content)values('demoted-'||c,c,m,'Denied');raise exception 'Demoted publication accepted';exception when insufficient_privilege then null;end;
 if not exists(select 1 from channel_posts where id='mod-'||c)then raise exception 'Existing member content lost';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 delete from channel_posts where id='mod-'||c;
 if (channel_dashboard(c)->>'posts')::int<>1 or (select post_count from channels where id=c)<>1 then raise exception 'Deletion totals failed';end if;
end $$;
rollback;
select 'PASS channel management: four-role authorization, true totals/30-day counts, 68-member/66-request keyset and handle lookup, owner settings/roles, moderator upload/publication, idempotent atomic approval, demotion revocation and deletion counts; fixtures rolled back' as result;

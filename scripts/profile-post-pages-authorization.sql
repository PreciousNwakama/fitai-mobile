begin;
do $$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();p uuid;template uuid;
begin
 select id into template from profiles order by created_at limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select person,person||'@fixture.invalid','{}' from unnest(array[a,b]) person;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select person,'Profile page fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,b]) person where p.id=template on conflict(id) do nothing;
 update profiles set profile_visibility='public' where id=a;
 insert into community_posts(user_id,content,created_at) select a,'Profile page fixture '||i,'2099-01-01T00:00:00.123456Z'::timestamptz from generate_series(1,60) i;
 insert into community_posts(user_id,content,audience_scope,created_at) values(a,'Profile page private fixture','only_me','2099-01-01T00:00:00.123456Z') returning id into p;
 insert into community_posts(user_id,content,created_at) select b,'Profile repost fixture '||i,'2098-01-01'::timestamptz from generate_series(1,3) i;
 insert into community_reposts(user_id,post_id,created_at) select a,id,'2099-01-01T00:00:00.123456Z'::timestamptz from community_posts where user_id=b and content like 'Profile repost fixture %';
 perform set_config('page.a',a::text,true);perform set_config('page.b',b::text,true);perform set_config('page.private',p::text,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('page.a')::uuid;b uuid:=current_setting('page.b')::uuid;p uuid:=current_setting('page.private')::uuid; payload jsonb;item jsonb; seen text[]:='{}'; boundary_time timestamptz;boundary_key text; previous_time timestamptz;previous_key text; fixture_count integer:=0;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 for page in 1..5 loop
  payload:=get_profile_post_page(a,boundary_time,boundary_key,20);
  for item in select value from jsonb_array_elements(payload->'items') with ordinality where ordinality<=20 loop
   if item->>'entry_key'=any(seen) then raise exception 'Duplicate page entry';end if;
   if previous_time is not null and (previous_time,previous_key)<((item->>'event_at')::timestamptz,item->>'entry_key') then raise exception 'Unsorted mixed page';end if;
   previous_time:=(item->>'event_at')::timestamptz;previous_key:=item->>'entry_key';
   seen:=array_append(seen,item->>'entry_key');
   if item->>'content' like 'Profile page %' or item->>'content' like 'Profile repost fixture %' then fixture_count:=fixture_count+1;end if;
  end loop;
  if jsonb_array_length(payload->'items')<=20 then exit;end if;
  item:=(payload->'items')->19;boundary_time:=(item->>'event_at')::timestamptz;boundary_key:=item->>'entry_key';
 end loop;
 if fixture_count<>64 then raise exception 'Older/tied posts or reposts missing: %',fixture_count;end if;
 insert into community_likes(post_id,user_id) values(p,a) on conflict(post_id,user_id) do nothing;
 insert into community_likes(post_id,user_id) values(p,a) on conflict(post_id,user_id) do nothing;
 if (select count(*) from community_likes where post_id=p and user_id=a)<>1 then raise exception 'Duplicate like';end if;
 if (get_post_likes(array[p])->0->>'likes')::integer<>1 or not (get_post_likes(array[p])->0->>'liked')::boolean then raise exception 'Real engagement missing';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select 1 from community_posts where id=p) then raise exception 'Private post leaked';end if;
 if jsonb_array_length(get_post_likes(array[p]))<>0 then raise exception 'Private engagement leaked';end if;
 begin insert into community_likes(post_id,user_id) values(p,b);raise exception 'Private post like allowed';exception when insufficient_privilege then null;end;
 delete from community_likes where post_id=p and user_id=a;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if not exists(select 1 from community_likes where post_id=p and user_id=a) then raise exception 'Cross-account unlike allowed';end if;
 delete from community_likes where post_id=p and user_id=a;
end $$;
reset role;
update profiles set profile_visibility='private' where id=current_setting('page.a')::uuid;
set local role authenticated;
do $$
begin
 perform set_config('request.jwt.claim.sub',current_setting('page.b'),true);
 begin perform get_profile_post_page(current_setting('page.a')::uuid);raise exception 'Private profile exposed';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'PASS rolled-back profile pages: 64 tied mixed entries, older pages, no duplicates, profile/audience privacy and account-scoped likes' as result;

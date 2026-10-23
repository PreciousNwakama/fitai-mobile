begin;
do $$
declare viewer uuid:=gen_random_uuid(); hidden uuid:=gen_random_uuid(); blocked uuid:=gen_random_uuid(); reverse_block uuid:=gen_random_uuid(); related uuid:=gen_random_uuid(); exact_id uuid:=gen_random_uuid(); template uuid; person uuid; ids uuid[]:=array[]::uuid[]; needle text:='peoplefixture'||replace(gen_random_uuid()::text,'-','');
begin
 select id into template from profiles limit 1;
 ids:=array[viewer,hidden,blocked,reverse_block,related,exact_id];
 for i in 1..35 loop ids:=array_append(ids,gen_random_uuid());end loop;
 insert into auth.users(id,email,raw_user_meta_data) select x,x||'@fixture.invalid','{}' from unnest(ids) x;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select x,needle,p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(ids) x where p.id=template on conflict(id) do nothing;
 update profiles set full_name=needle,handle=needle||replace(id::text,'-',''),profile_visibility='public' where id=any(ids);
 update profiles set handle=needle where id=exact_id;
 update profiles set profile_visibility='private' where id in(hidden,related);
 insert into social_follows(follower_id,following_id,status) values(viewer,related,'following');
 insert into message_user_blocks(blocker_id,blocked_id) values(viewer,blocked),(reverse_block,viewer);
 perform set_config('p.viewer',viewer::text,true);perform set_config('p.hidden',hidden::text,true);perform set_config('p.blocked',blocked::text,true);perform set_config('p.reverse',reverse_block::text,true);perform set_config('p.related',related::text,true);perform set_config('p.exact',exact_id::text,true);perform set_config('p.term',needle,true);
end $$;
set local role authenticated;
do $$
declare term text:=current_setting('p.term'); a uuid[]; b uuid[]; first_id uuid;
begin
 perform set_config('request.jwt.claim.sub',current_setting('p.viewer'),true);
 select array_agg(id) into a from search_peefit_people(term,0);
 select array_agg(id) into b from search_peefit_people(term,30);
 if cardinality(a)<>30 or cardinality(b)<>7 then raise exception 'Pagination/visibility mismatch: %, %',cardinality(a),cardinality(b);end if;
 if a&&b then raise exception 'Repeated page';end if;
 select id into first_id from search_peefit_people('@'||term,0) limit 1;
 if first_id<>current_setting('p.exact')::uuid then raise exception 'Exact handle not first';end if;
 if not(current_setting('p.related')::uuid=any(a||b)) then raise exception 'Related private profile absent';end if;
 if current_setting('p.hidden')::uuid=any(a||b) or current_setting('p.blocked')::uuid=any(a||b) or current_setting('p.reverse')::uuid=any(a||b) or current_setting('p.viewer')::uuid=any(a||b) then raise exception 'Unauthorized discovery';end if;
 if exists(select 1 from search_peefit_people('x',0)) then raise exception 'Short query allowed';end if;
 if exists(select 1 from search_peefit_people('%_',0) where full_name=term) then raise exception 'Wildcard injection';end if;
 insert into social_follows(follower_id,following_id,status) values(current_setting('p.viewer')::uuid,current_setting('p.exact')::uuid,'blocked');
 if exists(select 1 from search_peefit_people(term,0) where id=current_setting('p.exact')::uuid) then raise exception 'Social block ignored';end if;
 update social_follows set status='blocked' where follower_id=current_setting('p.viewer')::uuid and following_id=current_setting('p.related')::uuid;
 if exists(select 1 from search_peefit_people(term,0) where id=current_setting('p.related')::uuid) then raise exception 'Blocked relationship ignored';end if;
 if has_function_privilege('anon','public.search_peefit_people(text,integer)','EXECUTE') then raise exception 'Anonymous execute granted';end if;
 perform set_config('request.jwt.claim.sub','',true);
 if exists(select 1 from search_peefit_people(term,0)) then raise exception 'Missing account allowed';end if;
end $$;
rollback;

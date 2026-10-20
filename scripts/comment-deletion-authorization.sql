begin;
do $$
declare owner uuid:=gen_random_uuid();author uuid:=gen_random_uuid();outsider uuid:=gen_random_uuid();template uuid;
begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data)select id,id||'@fixture.invalid','{}' from unnest(array[owner,author,outsider])id;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select z,'Comment deletion fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[owner,author,outsider])z where p.id=template on conflict(id)do nothing;
 perform set_config('cd.owner',owner::text,true);perform set_config('cd.author',author::text,true);perform set_config('cd.outsider',outsider::text,true);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('cd.owner'),true);
do $$declare post uuid;begin
 post:=publish_community_post(jsonb_build_object('content','Comment delete fixture','category','general','post_type','general','audience_scope','everyone'));
 perform set_config('cd.post',post::text,true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('cd.author'),true);
do $$declare root uuid:=gen_random_uuid();plain uuid:=gen_random_uuid();begin
 insert into community_comments(id,post_id,user_id,content)values(root,current_setting('cd.post')::uuid,auth.uid(),chr(128293)),(plain,current_setting('cd.post')::uuid,auth.uid(),'Text comment');
 perform set_config('cd.root',root::text,true);perform set_config('cd.plain',plain::text,true);
end $$;
select set_config('request.jwt.claim.sub',current_setting('cd.outsider'),true);
do $$declare child uuid:=gen_random_uuid();nested uuid:=gen_random_uuid();begin
 insert into community_comments(id,post_id,user_id,content,parent_comment_id)values(child,current_setting('cd.post')::uuid,auth.uid(),chr(128525),current_setting('cd.root')::uuid),(nested,current_setting('cd.post')::uuid,auth.uid(),chr(128079),child);
 insert into community_comment_likes(comment_id,user_id)values(current_setting('cd.root')::uuid,auth.uid());
 perform set_config('cd.child',child::text,true);perform set_config('cd.nested',nested::text,true);
 delete from community_comments where id=current_setting('cd.root')::uuid;
 if not exists(select 1 from community_comments where id=current_setting('cd.root')::uuid)then raise exception 'Other account deleted comment';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('cd.owner'),true);
do $$begin
 delete from community_comments where id=current_setting('cd.root')::uuid;
 if not exists(select 1 from community_comments where id=current_setting('cd.root')::uuid)then raise exception 'Post owner deleted another author comment';end if;
 insert into community_comment_pins(comment_id,post_id,pinned_by)values(current_setting('cd.root')::uuid,current_setting('cd.post')::uuid,auth.uid());
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 begin delete from community_comments where id=current_setting('cd.root')::uuid;exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$begin if not exists(select 1 from community_comments where id=current_setting('cd.root')::uuid)then raise exception 'Anonymous comment delete allowed';end if;end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('cd.author'),true);
do $$begin
 delete from community_comments where id=current_setting('cd.child')::uuid;
 if not exists(select 1 from community_comments where id=current_setting('cd.child')::uuid)then raise exception 'Parent author deleted another user reply directly';end if;
 delete from community_comments where id=current_setting('cd.root')::uuid and post_id=gen_random_uuid() and user_id=auth.uid();
 if not exists(select 1 from community_comments where id=current_setting('cd.root')::uuid)then raise exception 'Wrong post scope deleted comment';end if;
 delete from community_comments where id=current_setting('cd.root')::uuid and post_id=current_setting('cd.post')::uuid and user_id=auth.uid();
 if exists(select 1 from community_comments where id in(current_setting('cd.root')::uuid,current_setting('cd.child')::uuid,current_setting('cd.nested')::uuid))then raise exception 'Parent/reply cascade failed';end if;
 if exists(select 1 from community_comment_likes where comment_id=current_setting('cd.root')::uuid)or exists(select 1 from community_comment_pins where comment_id=current_setting('cd.root')::uuid)then raise exception 'Like/pin cascade failed';end if;
 if not exists(select 1 from community_comments where id=current_setting('cd.plain')::uuid)then raise exception 'Unrelated comment deleted';end if;
 delete from community_comments where id=current_setting('cd.root')::uuid;
 delete from community_comments where id=current_setting('cd.plain')::uuid and user_id=auth.uid();
 if exists(select 1 from community_comments where id=current_setting('cd.plain')::uuid)then raise exception 'Text comment deletion failed';end if;
end $$;
reset role;
rollback;
select 'PASS comment deletion: author, post owner, unrelated account and anonymous; emoji/text, scoped deletion, repeated delete, nested reply and like/pin cascade; all fixtures rolled back' result;

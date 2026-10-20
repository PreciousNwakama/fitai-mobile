begin;
do $$declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();c uuid:=gen_random_uuid();frame uuid:=gen_random_uuid();template uuid;begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data)select id,id||'@fixture.invalid','{}'from unnest(array[a,b,c])id;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select z,'Story engagement fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,b,c])z where p.id=template on conflict do nothing;
 insert into community_stories(id,user_id,media_type,media_url,audience_scope,expires_at)values(frame,a,'image','https://fixture.invalid/story.jpg','everyone',now()+interval '1 hour');
 perform set_config('se.wrong_thread',gen_random_uuid()::text,true);
 insert into message_threads(id,user1_id,user2_id,thread_type,created_by)values(current_setting('se.wrong_thread')::uuid,least(b,c),greatest(b,c),'private',b);
 perform set_config('se.a',a::text,true);perform set_config('se.b',b::text,true);perform set_config('se.c',c::text,true);perform set_config('se.story',frame::text,true);perform set_config('se.message',gen_random_uuid()::text,true);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('se.b'),true);
do $$declare s jsonb;destination jsonb;receipt jsonb;wrong_thread uuid;begin
 s:=set_story_like(current_setting('se.story')::uuid,auth.uid(),true);perform set_story_like(current_setting('se.story')::uuid,auth.uid(),true);
 perform set_story_like(current_setting('se.story')::uuid,auth.uid(),false);perform set_story_like(current_setting('se.story')::uuid,auth.uid(),true);
 if not(s->>'liked')::boolean or s->'count'<>'null'::jsonb then raise exception 'Viewer state/count privacy failed';end if;
 begin perform set_story_like(current_setting('se.story')::uuid,current_setting('se.c')::uuid,true);raise exception 'Spoofed like accepted';exception when insufficient_privilege then null;end;
 begin insert into community_story_likes(story_id,user_id)values(current_setting('se.story')::uuid,current_setting('se.c')::uuid);raise exception 'Direct forged like accepted';exception when insufficient_privilege then null;end;
 destination:=resolve_story_reply(current_setting('se.story')::uuid,auth.uid());perform set_config('se.thread',destination->>'threadId',true);
 if destination->>'ownerId'<>current_setting('se.a')then raise exception 'Wrong derived owner';end if;
 receipt:=send_story_reply(current_setting('se.story')::uuid,auth.uid(),current_setting('se.message')::uuid,current_setting('se.thread')::uuid,'Private story reply');
 perform send_story_reply(current_setting('se.story')::uuid,auth.uid(),current_setting('se.message')::uuid,current_setting('se.thread')::uuid,'Private story reply');
 if receipt->>'receiver_id'<>current_setting('se.a')or receipt->>'story_reply_id'<>current_setting('se.story')then raise exception 'Wrong reply recipient/reference';end if;
 if(select count(*)from messages where id=current_setting('se.message')::uuid)<>1 then raise exception 'Duplicate reply';end if;
 wrong_thread:=current_setting('se.wrong_thread')::uuid;
 begin perform send_story_reply(current_setting('se.story')::uuid,auth.uid(),gen_random_uuid(),wrong_thread,'Wrong destination');raise exception 'Wrong destination accepted';exception when insufficient_privilege then null;end;
 begin insert into messages(id,thread_id,sender_id,receiver_id,content,message_type,story_reply_id)values(gen_random_uuid(),wrong_thread,auth.uid(),current_setting('se.c')::uuid,'Forged reference','text',current_setting('se.story')::uuid);raise exception 'Direct forged recipient accepted';exception when insufficient_privilege then null;end;
 if not(get_story_reply_context(current_setting('se.message')::uuid,auth.uid())->>'available')::boolean then raise exception 'Live quote missing';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('se.a'),true);
do $$begin
 if(get_story_engagement(current_setting('se.story')::uuid,auth.uid())->>'count')::int<>1 then raise exception 'Owner count incorrect';end if;
 if not exists(select 1 from messages where id=current_setting('se.message')::uuid and content='Private story reply')then raise exception 'Owner did not receive reply';end if;
 if not exists(select 1 from notifications where user_id=auth.uid()and type='message')then raise exception 'Normal message notification absent';end if;
 begin perform resolve_story_reply(current_setting('se.story')::uuid,auth.uid());raise exception 'Self reply accepted';exception when insufficient_privilege then null;end;
 begin perform set_story_like(current_setting('se.story')::uuid,auth.uid(),true);raise exception 'Owner self like accepted';exception when insufficient_privilege then null;end;
 update community_stories set audience_scope='only_me'where id=current_setting('se.story')::uuid;
end $$;
select set_config('request.jwt.claim.sub',current_setting('se.b'),true);
do $$begin
 begin perform set_story_like(current_setting('se.story')::uuid,auth.uid(),false);raise exception 'Restricted like accepted';exception when insufficient_privilege then null;end;
 begin perform send_story_reply(current_setting('se.story')::uuid,auth.uid(),gen_random_uuid(),current_setting('se.thread')::uuid,'Restricted reply');raise exception 'Restricted reply accepted';exception when insufficient_privilege then null;end;
 if(get_story_reply_context(current_setting('se.message')::uuid,auth.uid())->>'available')::boolean then raise exception 'Restricted quote leaked';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('se.c'),true);
do $$begin
 if exists(select 1 from community_story_likes)then raise exception 'Other viewers like identity leaked';end if;
 begin perform get_story_reply_context(current_setting('se.message')::uuid,auth.uid());raise exception 'Outsider quote leaked';exception when insufficient_privilege then null;end;
end $$;
reset role;
update community_stories set audience_scope='everyone'where id=current_setting('se.story')::uuid;
insert into social_follows(follower_id,following_id,status)values(current_setting('se.a')::uuid,current_setting('se.b')::uuid,'blocked');
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('se.b'),true);
do $$begin
 begin perform get_story_engagement(current_setting('se.story')::uuid,auth.uid());raise exception 'Blocked like lookup accepted';exception when insufficient_privilege then null;end;
 begin perform resolve_story_reply(current_setting('se.story')::uuid,auth.uid());raise exception 'Blocked reply accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
delete from social_follows where follower_id=current_setting('se.a')::uuid and following_id=current_setting('se.b')::uuid;
update community_stories set audience_scope='everyone',expires_at=now()-interval '1 second'where id=current_setting('se.story')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('se.b'),true);
do $$begin
 begin perform set_story_like(current_setting('se.story')::uuid,auth.uid(),true);raise exception 'Expired like accepted';exception when insufficient_privilege then null;end;
 begin perform send_story_reply(current_setting('se.story')::uuid,auth.uid(),gen_random_uuid(),current_setting('se.thread')::uuid,'Expired reply');raise exception 'Expired reply accepted';exception when insufficient_privilege then null;end;
 perform send_story_reply(current_setting('se.story')::uuid,auth.uid(),current_setting('se.message')::uuid,current_setting('se.thread')::uuid,'Private story reply');
 if(get_story_reply_context(current_setting('se.message')::uuid,auth.uid())->>'available')::boolean then raise exception 'Expired quote leaked';end if;
 if not exists(select 1 from messages where id=current_setting('se.message')::uuid and content='Private story reply')then raise exception 'Expiry removed confirmed reply';end if;
end $$;
reset role;
delete from community_stories where id=current_setting('se.story')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('se.b'),true);
do $$begin
 if(get_story_reply_context(current_setting('se.message')::uuid,auth.uid())->>'available')::boolean then raise exception 'Deleted quote leaked';end if;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 begin perform get_story_engagement(current_setting('se.story')::uuid,current_setting('se.b')::uuid);raise exception 'Anonymous interaction allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
select 'PASS story likes/privacy/count, server-derived private reply and notification, duplicate retries, restricted/expired/deleted quotes, persisted reply text, account spoof and anonymous denial; all fixtures rolled back' result;

begin;
do $$
declare a uuid;b uuid;c uuid:=gen_random_uuid();d uuid:=gen_random_uuid();t uuid:=gen_random_uuid();
begin
 select id into a from auth.users order by created_at limit 1;select id into b from auth.users where id<>a order by created_at limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select person,person||'@fixture.invalid','{}' from unnest(array[c,d]) person;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select person,'Invitation fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[c,d]) person where p.id=a on conflict(id) do nothing;
 insert into message_threads(id,user1_id,thread_type,title,created_by) values(t,a,'group','Invitation acceptance',a);
 insert into message_thread_members(thread_id,user_id,role) values(t,a,'owner'),(t,b,'admin'),(t,c,'member');
 perform set_config('m5.t',t::text,true);perform set_config('m5.a',a::text,true);perform set_config('m5.b',b::text,true);perform set_config('m5.c',c::text,true);perform set_config('m5.d',d::text,true);
end $$;
set local role authenticated;
do $$
declare t uuid:=current_setting('m5.t')::uuid;a uuid:=current_setting('m5.a')::uuid;b uuid:=current_setting('m5.b')::uuid;c uuid:=current_setting('m5.c')::uuid;d uuid:=current_setting('m5.d')::uuid;code uuid;old_code uuid;delivery uuid:=gen_random_uuid();request uuid:=gen_random_uuid();result jsonb;
begin
 perform set_config('request.jwt.claim.sub',c::text,true);
 result:=get_group_invitation(t);code:=(result->>'token')::uuid;
 if (result->>'expiresAt')::timestamptz-clock_timestamp() not between interval '6 days 23 hours' and interval '7 days' then raise exception 'Wrong expiry';end if;
 begin perform manage_chat_group(t,'reset_qr');raise exception 'Member reset allowed';exception when insufficient_privilege then null;end;
 perform send_group_contact_invitation(t,d,delivery);perform send_group_contact_invitation(t,d,delivery);
 if (select count(*) from group_invitation_deliveries where id=delivery)<>1 then raise exception 'Delivery duplicated';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if get_group_invitation(t)->>'token'<>code::text then raise exception 'Token differs by member';end if;
 perform manage_chat_group(t,'approval',null,true);
 perform set_config('request.jwt.claim.sub',d::text,true);
 if is_chat_member(t) then raise exception 'Invitation autojoined';end if;
 begin perform get_chat_group_member_page(t);raise exception 'Preview exposes roster';exception when insufficient_privilege then null;end;
 result:=preview_group_invitation(code);
 if result ? 'members' or result ? 'notice' or result ? 'messages' then raise exception 'Preview leaks group data';end if;
 if join_group_invitation(code,request)->>'status'<>'pending' then raise exception 'Approval bypass';end if;
 if join_group_invitation(code,gen_random_uuid())->>'requestId'<>request::text then raise exception 'Duplicate pending request';end if;
 if is_chat_member(t) then raise exception 'Pending has membership';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);perform manage_chat_group(t,'approve',null,null,request);
 perform set_config('request.jwt.claim.sub',d::text,true);
 if not is_chat_member(t) or join_group_invitation(code,request)->>'status'<>'joined' then raise exception 'Approval/retry failed';end if;
 perform manage_chat_group(t,'leave');
 if join_group_invitation(code,request)->>'status'<>'renew' then raise exception 'Rejoin cannot renew approved request';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);perform manage_chat_group(t,'approval',null,false);
 perform set_config('request.jwt.claim.sub',d::text,true);
 if join_group_invitation(code,gen_random_uuid())->>'status'<>'joined' then raise exception 'Immediate join failed';end if;
 perform manage_chat_group(t,'leave');
 perform set_config('request.jwt.claim.sub',a::text,true);old_code:=code;perform manage_chat_group(t,'reset_qr');code:=(get_group_invitation(t)->>'token')::uuid;
 if old_code=code then raise exception 'Reset unchanged';end if;
 begin perform preview_group_invitation(old_code);raise exception 'Reset code usable';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claim.sub',d::text,true);
 begin perform join_group_invitation(old_code,request);raise exception 'Reset join usable';exception when invalid_parameter_value then null;end;
 perform set_config('m5.code',code::text,true);
end $$;
reset role;
do $$
declare t uuid:=current_setting('m5.t')::uuid;d uuid:=current_setting('m5.d')::uuid;a uuid:=current_setting('m5.a')::uuid;code uuid:=current_setting('m5.code')::uuid;
begin
 if (select count(*) from notifications where type='group_invite' and entity_id=t::text)<>1 then raise exception 'Notification duplicated';end if;
 if exists(select 1 from message_thread_members where thread_id=t and user_id=d) then raise exception 'Leaving failed';end if;
 insert into message_user_blocks(blocker_id,blocked_id) values(a,d);
 perform set_config('request.jwt.claim.sub',d::text,true);
 begin perform join_group_invitation(code,gen_random_uuid());raise exception 'Blocked joined';exception when insufficient_privilege then null;end;
 delete from message_user_blocks where blocker_id=a and blocked_id=d;
 update group_invitations set expires_at=clock_timestamp()-interval '1 second' where thread_id=t;
 begin perform join_group_invitation(code,gen_random_uuid());raise exception 'Expired joined';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if get_group_invitation(t)->>'token'=code::text then raise exception 'Expired token not renewed';end if;
 perform set_config('m5.code',get_group_invitation(t)->>'token',true);
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if preview_group_invitation(current_setting('m5.code')::uuid)->>'isMember'<>'false' then raise exception 'Anonymous preview invalid';end if;
 begin perform join_group_invitation(current_setting('m5.code')::uuid,gen_random_uuid());raise exception 'Anonymous joined';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$
declare t uuid:=current_setting('m5.t')::uuid;a uuid:=current_setting('m5.a')::uuid;d uuid:=current_setting('m5.d')::uuid;code uuid:=current_setting('m5.code')::uuid;people uuid[];n uuid:=gen_random_uuid();
begin
 insert into notifications(id,user_id,actor_id,type,entity_id,title,message,metadata) values(n,d,a,'group_invite',t::text,'Fixture','Fixture',jsonb_build_object('groupToken',code));
 perform set_config('request.jwt.claim.sub',d::text,true);
 insert into notification_preferences(user_id,community_notifications_enabled) values(d,true) on conflict(user_id) do update set community_notifications_enabled=true;
 if not chat_notification_push_allowed(n) then raise exception 'Current invitation push denied';end if;
 update notification_preferences set community_notifications_enabled=false where user_id=d;
 if chat_notification_push_allowed(n) then raise exception 'Disabled push allowed';end if;
 update notification_preferences set community_notifications_enabled=true where user_id=d;
 select array_agg(gen_random_uuid()) into people from generate_series(1,500-(select count(*) from message_thread_members where thread_id=t));
 insert into auth.users(id,email,raw_user_meta_data) select person,person||'@fixture.invalid','{}' from unnest(people) person;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select person,'Capacity fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(people) person where p.id=a on conflict(id) do nothing;
 insert into message_thread_members(thread_id,user_id,role) select t,person,'member' from unnest(people) person;
 begin perform join_group_invitation(code,gen_random_uuid());raise exception 'Full group joined';exception when program_limit_exceeded then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);perform manage_chat_group(t,'disband');
 if chat_notification_push_allowed(n) then raise exception 'Disbanded push allowed';end if;
 begin perform preview_group_invitation(code);raise exception 'Disbanded preview available';exception when invalid_parameter_value then null;end;
end $$;
set constraints all immediate;
rollback;
select 'PASS invitation fixtures: shared/renewed/reset seven-day token, anonymous limited preview, four roles, explicit join, approval, idempotent delivery/request, rejoin and blocking' as result;

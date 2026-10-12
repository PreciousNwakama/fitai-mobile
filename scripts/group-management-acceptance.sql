begin;
do $$
declare a uuid;b uuid;c uuid:=gen_random_uuid();d uuid:=gen_random_uuid();e uuid:=gen_random_uuid();target uuid:=gen_random_uuid();before_id uuid:=gen_random_uuid();
begin
 select id into a from auth.users order by created_at limit 1;select id into b from auth.users where id<>a order by created_at limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select person,person||'@fixture.invalid','{}' from unnest(array[c,d,e]) person;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select person,'Group management fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[c,d,e]) person where p.id=a on conflict(id) do nothing;
 insert into message_threads(id,user1_id,thread_type,title,created_by) values(target,a,'group','Management acceptance',a);
 -- Simulate pre-rollout memberships; existing rows retain NULL history boundaries.
 alter table message_thread_members disable trigger enforce_group_membership;
 insert into message_thread_members(thread_id,user_id,role,history_visible_from) values(target,a,'owner',null),(target,b,'admin',null),(target,e,'admin',null);
 set constraints all immediate;
 alter table message_thread_members enable trigger enforce_group_membership;
 set constraints all deferred;
 insert into notification_preferences(user_id,community_notifications_enabled) values(b,false) on conflict(user_id) do update set community_notifications_enabled=false;
 insert into messages(id,thread_id,sender_id,content,message_type,media_url,media_type) values(before_id,target,a,'older history fixture','image','https://fixture.invalid/'||a||'/'||target||'/'||before_id||'.jpg','image');
 insert into storage.objects(bucket_id,name,owner) values('message_media',a||'/'||target||'/'||before_id||'.jpg',a);
 insert into message_thread_members(thread_id,user_id,role) values(target,c,'member');
 perform set_config('peefit.m4.target',target::text,true);perform set_config('peefit.m4.a',a::text,true);perform set_config('peefit.m4.b',b::text,true);perform set_config('peefit.m4.c',c::text,true);perform set_config('peefit.m4.d',d::text,true);perform set_config('peefit.m4.e',e::text,true);perform set_config('peefit.m4.before',before_id::text,true);
 update notification_preferences set community_notifications_enabled=true where user_id in(a,b,c,e);
end $$;
set local role authenticated;
do $$
declare t uuid:=current_setting('peefit.m4.target')::uuid;a uuid:=current_setting('peefit.m4.a')::uuid;b uuid:=current_setting('peefit.m4.b')::uuid;c uuid:=current_setting('peefit.m4.c')::uuid;e uuid:=current_setting('peefit.m4.e')::uuid;old_id uuid:=current_setting('peefit.m4.before')::uuid; affected integer;
begin
 perform set_config('request.jwt.claim.sub',c::text,true);
 if exists(select 1 from messages where id=old_id) then raise exception 'New member reads pre-join message';end if;
 if exists(select 1 from storage.objects where bucket_id='message_media' and name=a||'/'||t||'/'||old_id||'.jpg') then raise exception 'Storage RLS crosses join boundary';end if;
 if can_read_chat_object(a||'/'||t||'/'||old_id||'.jpg') then raise exception 'New member reads pre-join media';end if;
 if jsonb_array_length(search_group_chat_history(t)->'messages')<>0 then raise exception 'History search crosses join boundary';end if;
 if exists(select 1 from search_own_chat_messages('older history')) then raise exception 'Global search crosses join boundary';end if;
 update message_thread_members set role='owner' where thread_id=t and user_id=c;get diagnostics affected=row_count;if affected<>0 then raise exception 'Self promotion allowed';end if;
 update message_threads set title='Unauthorized' where id=t;get diagnostics affected=row_count;if affected<>0 then raise exception 'Direct group edit allowed';end if;
 begin perform update_group_details(t,'Bad');raise exception 'Member name edit allowed';exception when insufficient_privilege then null;end;
 begin perform manage_chat_group(t,'approval',null,true);raise exception 'Member management allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if not exists(select 1 from messages where id=old_id) then raise exception 'Legacy member lost history';end if;
 if not exists(select 1 from storage.objects where bucket_id='message_media' and name=a||'/'||t||'/'||old_id||'.jpg') then raise exception 'Legacy member lost storage';end if;
 perform update_group_personal_settings(t,null,true);
 perform update_group_details(t,'Renamed','Current notice');
 if get_group_management(t)->>'notice'<>'Current notice' then raise exception 'Notice not saved';end if;
 begin perform manage_chat_group(t,'remove',e);raise exception 'Admin removed peer admin';exception when insufficient_privilege then null;end;
 begin perform manage_chat_group(t,'remove',a);raise exception 'Admin removed owner';exception when insufficient_privilege then null;end;
 begin perform manage_chat_group(t,'admin',c,true);raise exception 'Admin promoted member';exception when insufficient_privilege then null;end;
 begin perform manage_chat_group(t,'transfer',c);raise exception 'Admin transferred owner';exception when insufficient_privilege then null;end;
 perform manage_chat_group(t,'remove',c);
 perform set_config('request.jwt.claim.sub',c::text,true);
 if is_chat_member(t) or exists(select 1 from messages where thread_id=t) then raise exception 'Removed member reads history';end if;
 if not exists(select 1 from group_access_events where user_id=c and thread_id=t) then raise exception 'Removal event not visible';end if;
 begin insert into storage.objects(bucket_id,name,owner) values('message_media',c||'/'||t||'/'||gen_random_uuid()||'.jpg',c);raise exception 'Removed member uploaded';exception when insufficient_privilege then null;end;
 begin insert into messages(thread_id,sender_id,content) values(t,c,'unauthorized');raise exception 'Removed member sent';exception when insufficient_privilege then null;end;
 begin perform get_chat_group_member_page(t);raise exception 'Removed member reads directory';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform manage_chat_group(t,'leave');raise exception 'Owner left ownerless group';exception when insufficient_privilege then null;end;
 perform update_group_details(t,null,'Notice refresh fixture');
 perform update_group_details(t,null,'Current notice');
 perform manage_chat_group(t,'admin',e,false);
 perform manage_chat_group(t,'approval',null,true);
 perform manage_chat_group(t,'reset_qr');perform manage_chat_group(t,'reset_qr');
 perform manage_chat_group(t,'transfer',b);
 perform manage_chat_group(t,'leave');
 if is_chat_member(t) or exists(select 1 from message_threads where id=t) or can_read_chat_object(a||'/'||t||'/'||old_id||'.jpg') then raise exception 'Creator shortcut retains access';end if;
 if exists(select 1 from storage.objects where bucket_id='message_media' and name=a||'/'||t||'/'||old_id||'.jpg') then raise exception 'Creator reads own storage after leave';end if;
 begin insert into messages(thread_id,sender_id,content) values(t,a,'creator after leave');raise exception 'Creator sent after leave';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',current_setting('peefit.m4.d'),true);
 begin perform get_group_management(t);raise exception 'Outsider reads management';exception when insufficient_privilege then null;end;
 begin perform manage_chat_group(t,'disband');raise exception 'Outsider disbanded';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$
declare t uuid:=current_setting('peefit.m4.target')::uuid;c uuid:=current_setting('peefit.m4.c')::uuid;r uuid:=gen_random_uuid();
begin
 insert into group_join_requests(id,thread_id,user_id) values(r,t,c);perform set_config('peefit.m4.request',r::text,true);
 if (select count(*) from message_thread_members where thread_id=t and role='owner')<>1 then raise exception 'Transfer broke owner invariant';end if;
 if not exists(select 1 from notifications where user_id=current_setting('peefit.m4.b')::uuid and entity_id=t::text) then raise exception 'Notice did not create notification';end if;
 perform set_config('request.jwt.claim.sub',current_setting('peefit.m4.b'),true);
 if exists(select 1 from notifications n where n.user_id=current_setting('peefit.m4.b')::uuid and n.entity_id=t::text and chat_notification_push_allowed(n.id)) then raise exception 'Muted notice eligible for push';end if;
 if not exists(select 1 from group_invitations where thread_id=t and expires_at-created_at=interval '7 days') then raise exception 'QR reset expiry incorrect';end if;
end $$;
set local role authenticated;
do $$
declare t uuid:=current_setting('peefit.m4.target')::uuid;b uuid:=current_setting('peefit.m4.b')::uuid;c uuid:=current_setting('peefit.m4.c')::uuid;r uuid:=current_setting('peefit.m4.request')::uuid;sent uuid:=gen_random_uuid();
begin
 perform set_config('request.jwt.claim.sub',b::text,true);
 if jsonb_array_length(get_group_pending_requests(t))<>1 then raise exception 'Pending request missing';end if;
 perform manage_chat_group(t,'approve',null,null,r);perform manage_chat_group(t,'approve',null,null,r);
 if (select count(*) from message_thread_members where thread_id=t and user_id=c)<>1 then raise exception 'Duplicate approval';end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 if get_group_management(t)->>'notice'<>'Current notice' then raise exception 'Rejoin lost current notice';end if;
 if jsonb_array_length(search_group_chat_history(t)->'messages')<>0 then raise exception 'Rejoin reveals old messages';end if;
 insert into messages(id,thread_id,sender_id,content) values(sent,t,c,'post join');
 if not exists(select 1 from messages where id=sent) then raise exception 'New message invisible';end if;
 if not recall_direct_message(sent) then raise exception 'Recall rule broken';end if;
 begin perform manage_chat_group(t,'disband');raise exception 'Member disbanded';exception when insufficient_privilege then null;end;
end $$;
reset role;
-- Force deferred constraints now so rollback does not skip their validation.
set constraints all immediate;
do $$
declare t uuid:=current_setting('peefit.m4.target')::uuid;people uuid[];a uuid:=current_setting('peefit.m4.b')::uuid;
begin
 select array_agg(gen_random_uuid()) into people from generate_series(1,500-(select count(*) from message_thread_members where thread_id=t));
 insert into auth.users(id,email,raw_user_meta_data) select person,person||'@fixture.invalid','{}' from unnest(people) person;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select person,'Capacity fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(people) person where p.id=a on conflict(id) do nothing;
 insert into message_thread_members(thread_id,user_id,role) select t,person,'member' from unnest(people) person;
 begin insert into message_thread_members(thread_id,user_id,role) values(t,current_setting('peefit.m4.d')::uuid,'member');raise exception '501 members allowed';exception when program_limit_exceeded then null;end;
 begin delete from message_thread_members where thread_id=t and role='owner';raise exception 'Ownerless group allowed';exception when check_violation then null;end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('peefit.m4.b'),true);
select manage_chat_group(current_setting('peefit.m4.target')::uuid,'disband');
do $$
declare t uuid:=current_setting('peefit.m4.target')::uuid;
begin
 if is_chat_member(t) or exists(select 1 from messages where thread_id=t) then raise exception 'Disband access retained';end if;
 begin perform get_group_management(t);raise exception 'Disband management accessible';exception when insufficient_privilege then null;end;
end $$;
rollback;
select 'PASS group management: four roles, direct RLS escalation rejection, notice, removal/creator leave, transfer owner invariant, approval idempotency, rejoin/search/media boundaries, recall, 500 capacity and disband; all fixtures rolled back' result;

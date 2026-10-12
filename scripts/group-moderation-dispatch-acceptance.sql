begin;
do $$
declare a uuid;b uuid;c uuid:=gen_random_uuid();d uuid:=gen_random_uuid();t uuid:=gen_random_uuid();
begin
 select id into a from auth.users order by created_at limit 1;select id into b from auth.users where id<>a order by created_at limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select person,person||'@fixture.invalid','{}' from unnest(array[c,d]) person;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select person,'Milestone six fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[c,d]) person where p.id=a on conflict(id) do nothing;
 insert into message_threads(id,user1_id,thread_type,title,created_by) values(t,a,'group','Moderation acceptance',a);
 insert into message_thread_members(thread_id,user_id,role) values(t,a,'owner'),(t,b,'admin'),(t,c,'member');
 insert into notification_preferences(user_id,community_notifications_enabled) select person,true from unnest(array[a,b,c,d]) person on conflict(user_id) do update set community_notifications_enabled=true;
 perform set_config('m6.t',t::text,true);perform set_config('m6.a',a::text,true);perform set_config('m6.b',b::text,true);perform set_config('m6.c',c::text,true);perform set_config('m6.d',d::text,true);
end $$;
set local role authenticated;
do $$
declare t uuid:=current_setting('m6.t')::uuid;a uuid:=current_setting('m6.a')::uuid;b uuid:=current_setting('m6.b')::uuid;c uuid:=current_setting('m6.c')::uuid;d uuid:=current_setting('m6.d')::uuid;report uuid;code uuid;req uuid:=gen_random_uuid();n uuid;token text:='ExpoPushToken[fixture-'||t||']';
begin
 perform set_config('request.jwt.claim.sub',c::text,true);
 report:=report_chat_group(t,'harassment','Private fixture notes');
 if report_chat_group(t,'harassment','Retry')<>report then raise exception 'Report retry duplicated';end if;
 if not exists(select 1 from message_thread_reports where id=report and notes='Private fixture notes') then raise exception 'Own report missing';end if;
 begin perform report_chat_group(t,'invalid','');raise exception 'Invalid reason allowed';exception when invalid_parameter_value then null;end;
 begin perform report_chat_group(t,'other',repeat('x',2001));raise exception 'Oversize notes allowed';exception when invalid_parameter_value then null;end;
 begin perform report_chat_group(t,'other','wrong session',d);raise exception 'Report changed account accepted';exception when insufficient_privilege then null;end;
 begin perform claim_notification_jobs();raise exception 'Member claimed push work';exception when insufficient_privilege then null;end;
 begin perform verify_notification_worker('fake');raise exception 'Member inspected worker credential';exception when insufficient_privilege then null;end;
 begin perform create_group_event(c,a,'group_notice',t);raise exception 'Member forged event';exception when insufficient_privilege then null;end;
 begin insert into chat_moderation_reviewers(user_id) values(c);raise exception 'Member self-assigned reviewer';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if exists(select 1 from message_thread_reports where id=report) or is_chat_moderator() then raise exception 'Group owner reads reports';end if;
 perform register_notification_token(a,token,'android','Fixture');
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select 1 from message_thread_reports where id=report) then raise exception 'Admin reads reports';end if;
 begin perform register_notification_token(a,token,'android','Fixture');raise exception 'Wrong token account accepted';exception when insufficient_privilege then null;end;
 perform register_notification_token(b,token,'android','Fixture','zh');
 perform update_group_details(t,null,'New fixture notice');
 perform set_config('request.jwt.claim.sub',c::text,true);
 select id into n from notifications where user_id=c and type='group_notice' and entity_id=t::text;
 if n is null or resolve_group_notification(n)->>'screen'<>'GroupInfo' or not chat_notification_push_allowed(n) then raise exception 'Notice routing/dispatch failed';end if;
 perform update_group_personal_settings(t,null,true);
 if chat_notification_push_allowed(n) then raise exception 'Muted notice push allowed';end if;
 perform update_group_personal_settings(t,null,false);
 perform set_config('request.jwt.claim.sub',b::text,true);code:=(get_group_invitation(t)->>'token')::uuid;perform manage_chat_group(t,'approval',null,true);
 perform set_config('request.jwt.claim.sub',d::text,true);
 if exists(select 1 from message_thread_reports where id=report) then raise exception 'Nonmember reads report';end if;
 begin perform report_chat_group(t,'spam','');raise exception 'Nonmember reported';exception when insufficient_privilege then null;end;
 if resolve_group_notification(n) is not null then raise exception 'Other account resolved notification';end if;
 perform join_group_invitation(code,req);
 perform set_config('request.jwt.claim.sub',b::text,true);
 select id into n from notifications where user_id=b and type='group_join_request' and entity_id=t::text;
 if n is null or resolve_group_notification(n)->>'screen'<>'GroupManagement' or not chat_notification_push_allowed(n) then raise exception 'Pending request routing failed';end if;
 perform manage_chat_group(t,'reject',null,null,req);
 if chat_notification_push_allowed(n) then raise exception 'Resolved pending request still pushed';end if;
 perform set_config('request.jwt.claim.sub',d::text,true);
 select id into n from notifications where user_id=d and type='group_join_result' and entity_id=t::text;
 if n is null or resolve_group_notification(n)->>'screen'<>'GroupInvitation' or not chat_notification_push_allowed(n) then raise exception 'Declined result routing failed';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);perform manage_chat_group(t,'reset_qr');
 perform set_config('request.jwt.claim.sub',d::text,true);
 if resolve_group_notification(n)->>'screen'<>'Notifications' then raise exception 'Old approval result exposes reset invitation';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);code:=(get_group_invitation(t)->>'token')::uuid;
 perform set_config('request.jwt.claim.sub',d::text,true);
 req:=gen_random_uuid();perform join_group_invitation(code,req);
 perform set_config('request.jwt.claim.sub',a::text,true);perform manage_chat_group(t,'approve',null,null,req);
 perform set_config('request.jwt.claim.sub',d::text,true);
 select id into n from notifications where user_id=d and type='group_join_result' and metadata->>'requestId'=req::text;
 if not chat_notification_push_allowed(n) then raise exception 'Approval not dispatched';end if;
 perform set_config('m6.report',report::text,true);
 perform set_config('m6.token',token,true);
end $$;
reset role;
do $$
declare d uuid:=current_setting('m6.d')::uuid;b uuid:=current_setting('m6.b')::uuid;c uuid:=current_setting('m6.c')::uuid;t uuid:=current_setting('m6.t')::uuid;report uuid:=current_setting('m6.report')::uuid;
begin
 if (select count(*) from notification_push_tokens where token=current_setting('m6.token'))<>1 or not exists(select 1 from notification_push_tokens where token=current_setting('m6.token') and user_id=b) then raise exception 'Token remains across accounts';end if;
 if not exists(select 1 from notification_push_tokens where token=current_setting('m6.token') and registration_version=1 and preferred_language='zh') then raise exception 'Device language or registration version missing';end if;
 insert into chat_moderation_reviewers(user_id) values(d);
 update message_thread_reports set status='resolved' where id=report;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform report_chat_group(t,'spam','New incident after review',c);
 if not exists(select 1 from message_thread_reports where id=report and status='pending' and notes='New incident after review') then raise exception 'Report cannot reopen after review';end if;
 -- Hide unrelated production jobs only inside this rolled-back transaction.
 update notification_delivery_queue q set status='sent' from notifications n where n.id=q.notification_id and n.entity_id is distinct from t::text;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('m6.d'),true);
do $$ begin if not exists(select 1 from message_thread_reports where id=current_setting('m6.report')::uuid) then raise exception 'Authorized reviewer cannot read report';end if;end $$;
reset role;
set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
do $$
declare count_jobs integer;j notification_delivery_queue;begin
 if verify_notification_worker(repeat('a',64)) then raise exception 'Forged worker credential accepted';end if;
 insert into notification_worker_capabilities(token_hash,expires_at) values(encode(extensions.digest(repeat('b',64),'sha256'),'hex'),now()+interval '1 minute');
 if not verify_notification_worker(repeat('b',64)) or verify_notification_worker(repeat('b',64)) then raise exception 'Worker capability not single use';end if;
 select count(*) into count_jobs from claim_notification_jobs();if count_jobs=0 then raise exception 'No jobs claimed';end if;
 if exists(select 1 from claim_notification_jobs()) then raise exception 'Jobs double claimed';end if;
 select * into j from notification_delivery_queue where status='processing' limit 1;
 perform finish_notification_job(j.id,gen_random_uuid(),true);
 if (select status from notification_delivery_queue where id=j.id)<>'processing' then raise exception 'Wrong lease finished job';end if;
 perform finish_notification_job(j.id,j.lease_id,false,'fixture_retry');
 if (select next_attempt_at>now() from notification_delivery_queue where id=j.id) is not true then raise exception 'Backoff missing';end if;
 update notification_delivery_queue set status='processing',lease_until=now()-interval '1 second',next_attempt_at=now() where id=j.id;
 if not exists(select 1 from claim_notification_jobs() where id=j.id) then raise exception 'Expired claim not recovered';end if;
end $$;
reset role;
set constraints all immediate;
rollback;
select 'PASS moderation/dispatch: four roles, reporter/reviewer privacy, report validation/idempotency, notification routes/mute/results, device account transfer, worker privilege/forgery rejection, exclusive claims, lease recovery/backoff; fixtures rolled back' as result;

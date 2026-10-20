begin;
do $$declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();c uuid:=gen_random_uuid();template uuid;begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data)select id,id||'@fixture.invalid','{}' from unnest(array[a,b,c])id;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal,profile_visibility)
 select z,'Social consent fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal,'public' from profiles p cross join unnest(array[a,b,c])z where p.id=template on conflict(id)do update set profile_visibility='public';
 perform set_config('sf.a',a::text,true);perform set_config('sf.b',b::text,true);perform set_config('sf.c',c::text,true);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('sf.a'),true);
do $$declare a uuid:=auth.uid();b uuid:=current_setting('sf.b')::uuid;s jsonb;request_key uuid;begin
 perform set_peefit_follow(b,a,true);perform set_peefit_follow(b,a,true);
 s:=get_peefit_social_state(b,a);
 if not(s->>'following')::boolean or(s->>'followerCount')::int<>1 then raise exception 'Absolute follow/count failed';end if;
 perform set_peefit_follow(b,a,false);perform set_peefit_follow(b,a,false);
 if(get_peefit_social_state(b,a)->>'following')::boolean then raise exception 'Unfollow failed';end if;
 s:=request_peefit_friend(b,a);request_key:=(s->>'friendRequestId')::uuid;perform set_config('sf.request',request_key::text,true);
 if s->>'friendStatus'<>'pending_sent' or request_peefit_friend(b,a)->>'friendRequestId'<>request_key::text then raise exception 'Stable pending request failed';end if;
 begin perform respond_peefit_friend(request_key,a,'accepted');raise exception 'Requester accepted own request';exception when insufficient_privilege then null;end;
 begin update friend_requests set status='accepted'where friend_requests.id=request_key;raise exception 'Direct requester acceptance allowed';exception when insufficient_privilege then null;end;
 begin update friend_requests set recipient_id=current_setting('sf.c')::uuid where friend_requests.id=request_key;raise exception 'Identity rewrite allowed';exception when insufficient_privilege then null;end;
 begin perform set_peefit_follow(b,current_setting('sf.c')::uuid,true);raise exception 'Cross-account RPC allowed';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('sf.c'),true);
do $$begin
 if exists(select 1 from friend_requests where id=current_setting('sf.request')::uuid)then raise exception 'Outsider read relationship';end if;
 begin perform respond_peefit_friend(current_setting('sf.request')::uuid,auth.uid(),'accepted');raise exception 'Outsider accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('sf.b'),true);
do $$declare a uuid:=current_setting('sf.a')::uuid;request_key uuid:=current_setting('sf.request')::uuid;s jsonb;begin
 s:=request_peefit_friend(a,auth.uid());
 if s->>'friendStatus'<>'pending_received' or s->>'friendRequestId'<>request_key::text then raise exception 'Crossed request replaced incoming consent';end if;
 s:=respond_peefit_friend(request_key,auth.uid(),'declined');
 if s->>'friendStatus'<>'declined' then raise exception 'Decline failed';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('sf.a'),true);
do $$begin perform request_peefit_friend(current_setting('sf.b')::uuid,auth.uid());end $$;
select set_config('request.jwt.claim.sub',current_setting('sf.b'),true);
do $$declare request_key uuid:=current_setting('sf.request')::uuid;begin
 perform respond_peefit_friend(request_key,auth.uid(),'accepted');perform respond_peefit_friend(request_key,auth.uid(),'accepted');
 if get_peefit_social_state(current_setting('sf.a')::uuid,auth.uid())->>'friendStatus'<>'accepted' then raise exception 'Recipient acceptance not persisted';end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('sf.a'),true);
do $$begin
 if request_peefit_friend(current_setting('sf.b')::uuid,auth.uid())->>'friendStatus'<>'accepted' then raise exception 'Accepted request overwritten';end if;
 begin update friend_requests set status='pending'where id=current_setting('sf.request')::uuid;raise exception 'Direct accepted reset allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
update friend_requests set status='blocked'where id=current_setting('sf.request')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('sf.a'),true);
do $$begin
 begin perform request_peefit_friend(current_setting('sf.b')::uuid,auth.uid());raise exception 'Blocked request reopened';exception when insufficient_privilege then null;end;
 begin perform set_peefit_follow(current_setting('sf.b')::uuid,auth.uid(),true);raise exception 'Blocked user followed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$begin
 begin perform get_peefit_social_state(current_setting('sf.b')::uuid,current_setting('sf.a')::uuid);raise exception 'Anonymous state allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
select 'PASS profile social: absolute follow/count; stable and crossed requests; recipient-only accept/decline; restart-equivalent reads; requester/outsider/anonymous/spoofed account/identity rewrite/accepted reset/blocked denials. All fixtures rolled back.' result;

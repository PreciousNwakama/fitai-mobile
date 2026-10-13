begin;
do $$
declare a uuid:=gen_random_uuid();b uuid:=gen_random_uuid();m uuid:=gen_random_uuid();n uuid:=gen_random_uuid();c text:=gen_random_uuid()::text;template uuid;notification uuid;
begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select x,x||'@fixture.invalid','{}' from unnest(array[a,b,m,n]) x;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select x,'Channel link fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,b,m,n]) x where p.id=template on conflict(id) do nothing;
 insert into channels(id,owner_id,title,handle,visibility) values(c,a,'Private',c,'private'),(c||'-open',a,'Open',c||'-open','open'),(c||'-approval',a,'Approval',c||'-approval','approval');
 insert into channel_members(channel_id,user_id,role) values(c,b,'member'),(c,m,'moderator');
 insert into channel_posts(id,channel_id,author_id,content) values('post-'||c,c,a,'Private fixture');
 insert into notifications(user_id,type,title,message,entity_id,metadata) values(b,'message','Channel','Fixture',c,jsonb_build_object('channelId',c)) returning id into notification;
 perform set_config('fixture.owner',a::text,true);perform set_config('fixture.member',b::text,true);perform set_config('fixture.moderator',m::text,true);perform set_config('fixture.nonmember',n::text,true);perform set_config('fixture.channel',c,true);perform set_config('fixture.notification',notification::text,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('fixture.owner')::uuid;b uuid:=current_setting('fixture.member')::uuid;m uuid:=current_setting('fixture.moderator')::uuid;n uuid:=current_setting('fixture.nonmember')::uuid;c text:=current_setting('fixture.channel');note uuid:=current_setting('fixture.notification')::uuid;
begin
 perform set_config('request.jwt.claim.sub',b::text,true);
 if resolve_channel_link(c,'post-'||c)->>'postId'<>'post-'||c then raise exception 'Member link failed';end if;
 if resolve_channel_link(c||'-open','post-'||c) is not null then raise exception 'Cross-channel post resolution';end if;
 if not chat_notification_push_allowed(note) then raise exception 'Baseline channel push not eligible';end if;
 perform set_channel_muted(c,true);
 if not (channel_menu_state(c)->>'muted')::boolean or chat_notification_push_allowed(note) then raise exception 'Mute failed';end if;
 perform set_channel_muted(c,true);perform set_channel_muted(c,false);
 if not chat_notification_push_allowed(note) then raise exception 'Unmute failed';end if;
 begin perform chat_notification_push_allowed_before_channels(note);raise exception 'Mute bypass exposed';exception when insufficient_privilege then null;end;
 begin insert into channel_notification_preferences(channel_id,user_id,muted) values(c,a,true);raise exception 'Cross-account preference accepted';exception when insufficient_privilege then null;end;
 insert into channel_reports(channel_id,reporter_id,reason) values(c,b,'spam') on conflict do nothing;
 insert into channel_reports(channel_id,reporter_id,reason) values(c,b,'spam') on conflict do nothing;
 if (select count(*) from channel_reports where channel_id=c)<>1 then raise exception 'Duplicate report';end if;
 perform set_config('request.jwt.claim.sub',m::text,true);
 if not (channel_menu_state(c)->>'manager')::boolean then raise exception 'Moderator dashboard inaccessible';end if;
 if exists(select 1 from channel_notification_preferences where user_id=b) or exists(select 1 from channel_reports where reporter_id=b) then raise exception 'Account data leaked';end if;
 perform leave_channel(c);perform leave_channel(c);
 if resolve_channel_link(c,'post-'||c) is not null or can_manage_channel_posts(c) then raise exception 'Former moderator access';end if;
 perform set_config('request.jwt.claim.sub',n::text,true);
 if resolve_channel_link(c,null) is not null or resolve_channel_link(c,'post-'||c) is not null then raise exception 'Private shared link grants access';end if;
 begin perform join_channel(c);raise exception 'Private link membership bypass';exception when insufficient_privilege then null;end;
 begin perform set_channel_muted(c,true);raise exception 'Nonmember mute accepted';exception when insufficient_privilege then null;end;
 begin insert into channel_reports(channel_id,reporter_id,reason) values(c,n,'other');raise exception 'Nonmember private report';exception when insufficient_privilege then null;end;
 if resolve_channel_link(c||'-open',null) is null or is_channel_member(c||'-open') then raise exception 'Open preview auto-joined';end if;
 if join_channel(c||'-open')<>'joined' or join_channel(c||'-open')<>'joined' then raise exception 'Open join failed';end if;
 if (select count(*) from channel_members where channel_id=c||'-open' and user_id=n)<>1 then raise exception 'Duplicate membership';end if;
 if join_channel(c||'-approval','Reason')<>'pending' or join_channel(c||'-approval','Again')<>'pending' then raise exception 'Approval request failed';end if;
 if is_channel_member(c||'-approval') or (select count(*) from channel_join_requests where channel_id=c||'-approval' and user_id=n)<>1 then raise exception 'Approval bypass or duplicate';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if not (channel_menu_state(c)->>'owner')::boolean then raise exception 'Owner menu';end if;
 begin perform leave_channel(c);raise exception 'Owner leave accepted';exception when insufficient_privilege then null;end;
 if (select member_count from channels where id=c)<>2 then raise exception 'Leave count inaccurate';end if;
 delete from channel_posts where id='post-'||c;
 if resolve_channel_link(c,'post-'||c) is not null then raise exception 'Deleted post resolved';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);perform leave_channel(c);
 if chat_notification_push_allowed(note) or resolve_channel_link(c,null) is not null then raise exception 'Leave retained notifications/private access';end if;
end $$;
rollback;
select 'PASS rolled-back channel links/menu: owner/moderator/member/nonmember, private/deleted links, explicit idempotent joins, pending approvals, mute/unmute/push suppression, account privacy, reports and leave' as result;

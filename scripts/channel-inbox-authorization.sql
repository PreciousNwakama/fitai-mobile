begin;
do $$
declare a uuid:=gen_random_uuid();m uuid:=gen_random_uuid();b uuid:=gen_random_uuid();n uuid:=gen_random_uuid();template uuid;base text:=gen_random_uuid()::text;c text;
begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select z,z||'@fixture.invalid','{}' from unnest(array[a,m,b,n])z;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select z,'Inbox fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,m,b,n])z where p.id=template on conflict(id)do nothing;
 for i in 1..42 loop
  c:=base||'-'||i;
  insert into channels(id,owner_id,title,handle,visibility) values(c,a,'Inbox fixture',c,'private');
  insert into channel_posts(id,channel_id,author_id,content,created_at) values(gen_random_uuid()::text,c,a,'Fixture',now()-interval '1 day');
 end loop;
 insert into channel_members(channel_id,user_id,role) values(base||'-1',m,'moderator'),(base||'-1',b,'member'),(base||'-2',b,'member');
 perform set_config('ci.a',a::text,true);perform set_config('ci.m',m::text,true);perform set_config('ci.b',b::text,true);perform set_config('ci.n',n::text,true);perform set_config('ci.base',base,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('ci.a')::uuid;c text:=current_setting('ci.base')||'-1';other text:=current_setting('ci.base')||'-2';response jsonb;replay jsonb;request uuid:=gen_random_uuid();observed bigint;post_id text:=gen_random_uuid()::text;before_order bigint;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 if jsonb_array_length(channel_inbox_page())<>31 or channel_unread_total()<>42 then raise exception 'Incomplete owner inbox';end if;
 response:=mark_channels_read(array[c,'missing-channel']);
 if jsonb_array_length(response->'done')<>1 or jsonb_array_length(response->'failed')<>1 then raise exception 'Partial selection not reported';end if;
 begin update channel_read_state set read_through=9223372036854775807 where user_id=auth.uid();raise exception 'Direct read-boundary spoof allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',current_setting('ci.b'),true);
 if channel_unread_total()<>2 then raise exception 'Owner read leaked into member state';end if;
 perform mark_channels_read(array[c]);if channel_unread_total()<>1 then raise exception 'Member read did not persist';end if;
 perform set_config('request.jwt.claim.sub',current_setting('ci.m'),true);
 if channel_unread_total()<>1 then raise exception 'Moderator read leaked';end if;
 perform mark_channels_read(array[c]);if channel_unread_total()<>0 then raise exception 'Moderator cannot read';end if;
 perform set_config('request.jwt.claim.sub',current_setting('ci.n'),true);
 if channel_unread_total()<>0 or jsonb_array_length(channel_inbox_page())<>0 or exists(select 1 from channel_read_state where user_id<>auth.uid()) then raise exception 'Nonmember state exposed';end if;
 response:=mark_channels_read(array[c]);if jsonb_array_length(response->'done')<>0 or jsonb_array_length(response->'failed')<>1 then raise exception 'Nonmember marked channel';end if;
 begin perform channel_read_boundary(c);raise exception 'Nonmember captured private boundary';exception when insufficient_privilege then null;end;
 begin insert into channel_read_state(user_id,channel_id,read_through)values(a,c,1);raise exception 'Cross-account write allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 response:=mark_channels_read(all_channels=>true,excluded_ids=>array[other]);
 if jsonb_array_length(response->'done')<>41 or channel_unread_total()<>1 then raise exception 'Global selection/exclusion lost unloaded channels';end if;
 response:=mark_channels_read(all_channels=>true,request_id=>request);
 if jsonb_array_length(response->'done')<>42 or channel_unread_total()<>0 then raise exception 'Read all failed beyond loaded page';end if;
 insert into channel_posts(id,channel_id,author_id,content,created_at,read_order)values(post_id,c,a,'New after bulk read','1900-01-01',0);
 if channel_unread_total()<>1 then raise exception 'Later/backdated post was marked read';end if;
 replay:=mark_channels_read(all_channels=>true,request_id=>request);
 if replay<>response or channel_unread_total()<>1 then raise exception 'Lost acknowledgement retry cleared new posts';end if;
 observed:=channel_read_boundary(c)::bigint;
 insert into channel_posts(id,channel_id,author_id,content,created_at)values(gen_random_uuid()::text,c,a,'After viewed boundary','1900-01-01');
 perform mark_channels_read(array[c],observed_boundary=>observed);
 if channel_unread_total()<>1 then raise exception 'View boundary cleared unseen publication';end if;
 select read_order into before_order from channel_posts where id=post_id;
 begin update channel_posts set read_order=0 where id=post_id;exception when insufficient_privilege then null;end;
 if (select read_order from channel_posts where id=post_id)<>before_order then raise exception 'Publication order spoof allowed';end if;
 if (select count(*) from channel_read_state where user_id=a)<>42 then raise exception 'State lost unloaded channels';end if;
end $$;
reset role;
rollback;
select 'PASS channel inbox: four roles, 42-channel bulk read, exclusions, account isolation, direct-write denial, server publication boundaries, immutable order, partial failures and lost-ack replay; all rolled back' result;

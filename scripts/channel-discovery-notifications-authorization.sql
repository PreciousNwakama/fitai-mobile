begin;
do $$
declare a uuid:=gen_random_uuid();m uuid:=gen_random_uuid();b uuid:=gen_random_uuid();n uuid:=gen_random_uuid();template uuid;c text:=gen_random_uuid()::text;
begin
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data)select x,x||'@fixture.invalid','{}' from unnest(array[a,m,b,n])x;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)select x,'Discovery fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,m,b,n])x where p.id=template on conflict(id)do nothing;
 insert into channels(id,owner_id,title,handle,description,category,visibility)values(c,a,'Private fixture',c,'Private description',c,'private'),(c||'-open',a,'Open fixture',c||'-open','Search unique description',c,'open'),(c||'-approval',a,'Approval fixture',c||'-approval','Approval',c,'approval');
 insert into channel_members(channel_id,user_id,role)values(c,m,'moderator'),(c,b,'member');
 insert into notification_preferences(user_id,community_notifications_enabled)select x,true from unnest(array[a,m,b,n])x on conflict(user_id)do update set community_notifications_enabled=true;
 for i in 1..65 loop insert into channels(id,owner_id,title,handle,category,visibility,created_at)values(c||'-page-'||i,a,'Paged fixture',c||'-page-'||i,c,'open','2099-01-01');end loop;
 perform set_config('d.a',a::text,true);perform set_config('d.m',m::text,true);perform set_config('d.b',b::text,true);perform set_config('d.n',n::text,true);perform set_config('d.c',c,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('d.a')::uuid;m uuid:=current_setting('d.m')::uuid;b uuid:=current_setting('d.b')::uuid;n uuid:=current_setting('d.n')::uuid;c text:=current_setting('d.c');actor uuid;page jsonb;cursor jsonb;item jsonb;seen text[]:='{}';note uuid;request uuid;
begin
 foreach actor in array array[a,m,b,n]loop
  perform set_config('request.jwt.claim.sub',actor::text,true);
  page:=channel_directory('discover','',c);
  if exists(select 1 from jsonb_array_elements(page->'items')x where x->>'id'=c)then raise exception 'Private channel in discovery';end if;
  page:=channel_directory('mine','',c);
  if actor=n and jsonb_array_length(page->'items')<>0 then raise exception 'Nonmember private discovery leak';end if;
  if actor in(m,b) and (jsonb_array_length(page->'items')<>1 or page->'items'->0->>'members'<>'3')then raise exception 'Member count or private membership lost';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',n::text,true);
 page:=channel_directory('discover','Search unique description',c);if jsonb_array_length(page->'items')<>1 then raise exception 'Description search failed';end if;
 page:=channel_directory('discover',c||'-approval',c);if jsonb_array_length(page->'items')<>1 then raise exception 'Handle search failed';end if;
 for i in 1..4 loop
  page:=channel_directory('discover','',c,(cursor->>'created_at')::timestamptz,cursor->>'id');
  for item in select value from jsonb_array_elements(page->'items')with ordinality where ordinality<=30 loop
   if item->>'id'=any(seen)then raise exception 'Duplicate page';end if;seen:=array_append(seen,item->>'id');
  end loop;if jsonb_array_length(page->'items')<=30 then exit;end if;cursor:=page->'items'->29;
 end loop;
 if cardinality(seen)<>67 then raise exception 'Missing directory page';end if;
 begin perform channel_directory('invalid');raise exception 'Invalid filters allowed';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into channel_posts(id,channel_id,author_id,content)values('post-'||c,c,a,'Published');
 perform set_config('request.jwt.claim.sub',b::text,true);
 select id into note from notifications where type='channel_post' and metadata->>'postId'='post-'||c;
 if note is null or not chat_notification_push_allowed(note) or resolve_group_notification(note)->>'postId'<>'post-'||c then raise exception 'Post notification/navigation missing';end if;
 perform set_channel_muted(c,true);if chat_notification_push_allowed(note)then raise exception 'Muted channel push allowed';end if;perform set_channel_muted(c,false);
 perform set_config('request.jwt.claim.sub',n::text,true);
 if resolve_group_notification(note) is not null then raise exception 'Cross-account notification';end if;
 perform join_channel(c||'-approval','Fixture request');perform join_channel(c||'-approval','Repeat');
 if channel_directory('discover',c||'-approval',c)->'items'->0->>'status'<>'pending' then raise exception 'Pending status missing';end if;
 select id into request from channel_join_requests where channel_id=c||'-approval' and user_id=n;
 perform set_config('request.jwt.claim.sub',a::text,true);
 select id into note from notifications where type='channel_request' and metadata->>'requestId'=request::text;
 if note is null or (select count(*)from notifications where type='channel_request' and metadata->>'requestId'=request::text)<>1 or resolve_group_notification(note)->>'screen'<>'ChannelRequests' or not chat_notification_push_allowed(note)then raise exception 'Request notification/navigation/idempotency missing';end if;
 perform review_channel_request(c||'-approval',request,true);perform review_channel_request(c||'-approval',request,true);
 if chat_notification_push_allowed(note) then raise exception 'Resolved request still pushable';end if;
 perform set_config('request.jwt.claim.sub',n::text,true);
 select id into note from notifications where type='channel_result' and metadata->>'requestId'=request::text;
 if note is null or not chat_notification_push_allowed(note) or resolve_group_notification(note)->>'screen'<>'ChannelLink' then raise exception 'Approval result missing';end if;
 if channel_directory('mine','',c)->'items'->0->>'status'<>'joined' then raise exception 'Approved channel missing';end if;
 perform leave_channel(c||'-approval');if chat_notification_push_allowed(note)then raise exception 'Left membership still pushable';end if;
 perform join_channel(c||'-approval');
 perform set_config('request.jwt.claim.sub',a::text,true);perform review_channel_request(c||'-approval',request,false);
 perform set_config('request.jwt.claim.sub',n::text,true);select id into note from notifications where type='channel_result' and metadata->>'requestId'=request::text and metadata->>'status'='rejected';
 if note is null or not chat_notification_push_allowed(note) then raise exception 'Rejected nonmember result missing';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);delete from channel_posts where id='post-'||c;
 perform set_config('request.jwt.claim.sub',b::text,true);select id into note from notifications where type='channel_post' and metadata->>'postId'='post-'||c;
 if chat_notification_push_allowed(note)or resolve_group_notification(note)->>'screen'<>'Notifications' then raise exception 'Deleted post notification still exposes target';end if;
end $$;
reset role;
do $$begin if exists(select 1 from notifications n where n.entity_id like current_setting('d.c')||'%' and not exists(select 1 from notification_delivery_queue q where q.notification_id=n.id))then raise exception 'Server delivery queue missing';end if;end $$;
set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
do $$declare note uuid;begin select id into note from notifications where entity_id=current_setting('d.c')||'-approval' and type='channel_result' and metadata->>'status'='rejected';if note is null or not chat_notification_push_allowed(note)then raise exception 'Server worker cannot evaluate channel recipient';end if;end $$;
rollback;
select 'PASS rolled-back channel discovery/notifications: four roles, private exclusion, real counts/status, literal search, 67-channel keyset pagination, server event queue, mute, account isolation, explicit approval/rejection/retry, deleted targets and navigation' result;

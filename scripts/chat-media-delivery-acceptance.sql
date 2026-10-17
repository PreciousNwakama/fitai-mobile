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
declare t uuid:=current_setting('peefit.m4.target')::uuid;actor uuid;kind text;mid uuid;path text;
begin
 foreach actor in array array[current_setting('peefit.m4.a')::uuid,current_setting('peefit.m4.b')::uuid,current_setting('peefit.m4.c')::uuid] loop
  perform set_config('request.jwt.claim.sub',actor::text,true);
  foreach kind in array array['image','video','location'] loop
   mid:=gen_random_uuid();path:=actor||'/'||t||'/'||mid||case when kind='video' then '.mp4' else '.jpg' end;
   if kind<>'location' then insert into storage.objects(bucket_id,name,owner) values('message_media',path,actor);end if;
   insert into messages(id,thread_id,sender_id,message_type,media_type,media_url,location)
   values(mid,t,actor,kind,case when kind='location' then null else kind end,case when kind='location' then null else 'https://fixture.invalid/storage/v1/object/sign/message_media/'||path end,case when kind='location' then '{"latitude":31.38493,"longitude":121.04598}'::jsonb else null end);
   if not exists(select 1 from messages where id=mid) then raise exception 'Sender acknowledgement inaccessible';end if;
   perform set_config('request.jwt.claim.sub',current_setting('peefit.m4.b'),true);
   if not exists(select 1 from messages where id=mid) then raise exception 'Recipient cannot read %',kind;end if;
   if kind<>'location' and not exists(select 1 from storage.objects where bucket_id='message_media' and name=path) then raise exception 'Recipient media denied';end if;
   perform set_config('request.jwt.claim.sub',actor::text,true);
  end loop;
 end loop;
 perform set_config('request.jwt.claim.sub',current_setting('peefit.m4.d'),true);
 if exists(select 1 from messages where thread_id=t) then raise exception 'Nonmember reads group';end if;
 begin
  insert into messages(thread_id,sender_id,message_type,location) values(t,auth.uid(),'location','{"latitude":31,"longitude":121}'::jsonb);
  raise exception 'Nonmember sends group';
 exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
select 'PASS owner/admin/member photo/video/location persistence and recipient/media access; nonmember denied; all rolled back' result;

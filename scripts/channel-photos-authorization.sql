-- All temporary users, channels and storage metadata roll back.
begin;
do $$
declare a uuid:=gen_random_uuid();m uuid:=gen_random_uuid();b uuid:=gen_random_uuid();n uuid:=gen_random_uuid();template uuid;c text:=gen_random_uuid()::text;l text:=gen_random_uuid()::text;
begin
 if not exists(select 1 from storage.buckets where id='channel-photos' and public=false and file_size_limit=10485760) then raise exception 'Photo bucket privacy/limit mismatch';end if;
 select id into template from profiles limit 1;
 insert into auth.users(id,email,raw_user_meta_data) select z,z||'@fixture.invalid','{}' from unnest(array[a,m,b,n]) z;
 insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
 select z,'Photo fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[a,m,b,n]) z where p.id=template on conflict(id) do nothing;
 insert into channels(id,owner_id,title,handle,visibility,avatar_image) values(c,a,'Photo fixture',c,'private',null),(l,a,'Legacy fixture',l,'private','https://fixture.invalid/legacy.jpg');
 insert into channel_members(channel_id,user_id,role) values(c,m,'moderator'),(c,b,'member');
 perform set_config('cp.a',a::text,true);perform set_config('cp.m',m::text,true);perform set_config('cp.b',b::text,true);perform set_config('cp.n',n::text,true);perform set_config('cp.c',c,true);perform set_config('cp.l',l,true);
end $$;
set local role authenticated;
do $$
declare a uuid:=current_setting('cp.a')::uuid;c text:=current_setting('cp.c');actor uuid;path text:=a||'/'||c||'/photo.jpg';future text:=gen_random_uuid()::text;future_path text;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into storage.objects(bucket_id,name,owner) values('channel-photos',path,a);
 perform set_channel_photo(c,path);
 if (channel_dashboard(c)->'channel'->>'avatarImage')<>'storage://channel-photos/'||path then raise exception 'Photo not persisted in dashboard';end if;
 foreach actor in array array[current_setting('cp.m')::uuid,current_setting('cp.b')::uuid] loop
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if not exists(select 1 from storage.objects where bucket_id='channel-photos' and name=path) then raise exception 'Authorized member cannot read photo';end if;
  begin perform set_channel_photo(c,null);raise exception 'Nonowner changed photo';exception when insufficient_privilege then null;end;
  begin insert into storage.objects(bucket_id,name,owner) values('channel-photos',actor||'/'||c||'/forbidden.jpg',actor);raise exception 'Nonowner uploads channel photo';exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claim.sub',current_setting('cp.n'),true);
 if exists(select 1 from storage.objects where bucket_id='channel-photos' and name=path) then raise exception 'Private photo exposed to nonmember';end if;
 begin perform set_channel_photo(c,path);raise exception 'Nonmember changes photo';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform set_channel_photo(c,a||'/'||c||'/missing.jpg');raise exception 'Missing object accepted';exception when invalid_parameter_value then null;end;
 begin insert into channels(id,owner_id,title,handle,avatar_image) values(future,a,'Invalid photo',future,'file:///device/photo.jpg');raise exception 'Local URI accepted';exception when invalid_parameter_value then null;end;
 future_path:=a||'/'||future||'/new.jpg';
 insert into storage.objects(bucket_id,name,owner) values('channel-photos',future_path,a);
 insert into channels(id,owner_id,title,handle,avatar_image) values(future,a,'Created with photo',future,'storage://channel-photos/'||future_path);
 if not exists(select 1 from channels where id=future and avatar_image='storage://channel-photos/'||future_path) then raise exception 'Creation photo lost';end if;
 perform set_channel_photo(c,null);
 if exists(select 1 from channels where id=c and avatar_image is not null) then raise exception 'Clear not persisted';end if;
 if not exists(select 1 from channels where id=current_setting('cp.l') and avatar_image='https://fixture.invalid/legacy.jpg') then raise exception 'Legacy photo changed';end if;
end $$;
reset role;
rollback;
select 'PASS channel photos: owner creation/upload/update/clear, moderator/member reads but no mutation/upload, nonmember denial, missing/local URI rejection and legacy preservation; all rolled back' result;

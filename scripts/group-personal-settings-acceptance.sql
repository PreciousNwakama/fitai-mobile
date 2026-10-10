begin;
do $$
declare a uuid;b uuid;c uuid:=gen_random_uuid();d uuid:=gen_random_uuid();target uuid:=gen_random_uuid();other uuid:=gen_random_uuid();ids uuid[]:=array[]::uuid[]; message_id uuid;
begin
  select id into a from auth.users order by created_at limit 1;select id into b from auth.users where id<>a order by created_at limit 1;
  insert into auth.users(id,email,raw_user_meta_data) values(c,c||'@fixture.invalid','{}'),(d,d||'@fixture.invalid','{}');
  insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
    select person,'Personal settings fixture',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[c,d]) person where p.id=a on conflict(id) do nothing;
  update notification_preferences set community_notifications_enabled=true where user_id in(a,b,c);
  insert into message_threads(id,user1_id,thread_type,title,created_by) values(target,a,'group','Personal acceptance',a),(other,a,'group','Other group',a);
  insert into message_thread_members(thread_id,user_id,role) values(target,a,'owner'),(target,b,'admin'),(target,c,'member'),(other,a,'owner'),(other,b,'member');
  perform set_config('peefit.personal_target',target::text,true);perform set_config('peefit.personal_other',other::text,true);
  perform set_config('peefit.personal_owner',a::text,true);perform set_config('peefit.personal_admin',b::text,true);perform set_config('peefit.personal_member',c::text,true);perform set_config('peefit.personal_outsider',d::text,true);
  perform set_config('peefit.personal_name',(select full_name from profiles where id=a),true);
end $$;
set local role authenticated;
do $$
declare target uuid:=current_setting('peefit.personal_target')::uuid;other uuid:=current_setting('peefit.personal_other')::uuid; a uuid:=current_setting('peefit.personal_owner')::uuid; b uuid:=current_setting('peefit.personal_admin')::uuid; actor text;settings jsonb; page jsonb;notice uuid;
begin
  perform set_config('request.jwt.claim.sub',a::text,true);
  settings:=update_group_personal_settings(target,'Owner alias',true,true,false);
  if not(settings->>'muted')::boolean or not(settings->>'pinned')::boolean or (settings->>'showNicknames')::boolean then raise exception 'Settings not persisted';end if;
  if (select full_name from profiles where id=a)<>current_setting('peefit.personal_name') then raise exception 'Alias changed global name';end if;
  if (get_group_personal_settings(other)->>'alias') is not null then raise exception 'Alias crossed group';end if;
  begin perform update_group_personal_settings(target,repeat('x',51));raise exception 'Long alias accepted';exception when invalid_parameter_value then null;end;
  perform set_config('request.jwt.claim.sub',b::text,true);
  settings:=get_group_personal_settings(target);
  if (settings->>'muted')::boolean or (settings->>'pinned')::boolean or not(settings->>'showNicknames')::boolean then raise exception 'Preferences crossed account';end if;
  if not exists(select 1 from jsonb_array_elements(get_chat_group(target)->'members') m where m->>'id'=a::text and m->>'alias'='Owner alias') then raise exception 'Peers cannot see alias';end if;
  insert into messages(id,thread_id,sender_id,content,message_type) values(gen_random_uuid(),target,b,'Muted recipient fixture','text');
end $$;
reset role;
do $$
declare target uuid:=current_setting('peefit.personal_target')::uuid;a uuid:=current_setting('peefit.personal_owner')::uuid; n uuid;
begin
  select id into n from notifications where user_id=a and entity_id=target::text limit 1;
  if n is null then raise exception 'Muted member lost notification inbox';end if;
  if exists(select 1 from notification_delivery_queue where notification_id=n) then raise exception 'Muted alert queued';end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('peefit.personal_owner'),true);
select update_group_personal_settings(current_setting('peefit.personal_target')::uuid,null,false);
select set_config('request.jwt.claim.sub',current_setting('peefit.personal_admin'),true);
insert into messages(id,thread_id,sender_id,content,message_type) values(gen_random_uuid(),current_setting('peefit.personal_target')::uuid,auth.uid(),'Unmuted recipient fixture','text');
reset role;
do $$
declare target uuid:=current_setting('peefit.personal_target')::uuid;a uuid:=current_setting('peefit.personal_owner')::uuid;n uuid;
begin
  select notification_id into n from notification_delivery_queue q join notifications no on no.id=q.notification_id where no.user_id=a and no.entity_id=target::text limit 1;
  if n is null then raise exception 'Unmuted alert not queued';end if;
  perform set_config('peefit.personal_notice',n::text,true);
  for i in 1..20 loop
    insert into messages(id,thread_id,sender_id,content,message_type,media_url,media_type,created_at)
      values(gen_random_uuid(),target,case when i%2=1 then a else current_setting('peefit.personal_admin')::uuid end,'Check '||lpad(i::text,2,'0'),case when i=3 then 'image' else 'text' end,case when i=3 then 'https://fixture.invalid/photo.jpg' else null end,case when i=3 then 'image' else null end,now()-i*interval '1 minute');
  end loop;
end $$;
set local role authenticated;
do $$
declare target uuid:=current_setting('peefit.personal_target')::uuid; a uuid:=current_setting('peefit.personal_owner')::uuid;row_id uuid;page jsonb;actor text;first jsonb;second jsonb;
begin
  perform set_config('request.jwt.claim.sub',a::text,true);
  if not chat_notification_push_allowed(current_setting('peefit.personal_notice')::uuid) then raise exception 'Unmuted queued alert blocked';end if;
  perform update_group_personal_settings(target,null,true);
  if chat_notification_push_allowed(current_setting('peefit.personal_notice')::uuid) then raise exception 'Mute after queue did not suppress dispatch';end if;
  page:=search_group_chat_history(target,'Check');if jsonb_array_length(page->'messages')<>20 then raise exception 'History missing messages';end if;
  page:=search_group_chat_history(target,'Check',a);if jsonb_array_length(page->'messages')<>10 then raise exception 'Sender filter failed';end if;
  page:=search_group_chat_history(target,'Check',null,now()-interval '5 minutes',now()-interval '2 minutes');if jsonb_array_length(page->'messages')<>3 then raise exception 'Date filter failed';end if;
  page:=search_group_chat_history(target,'Check',null,null,null,true);if jsonb_array_length(page->'messages')<>1 then raise exception 'Media filter failed';end if;
  first:=search_group_chat_history(target,'Check',null,null,null,false,null,null,5);
  second:=search_group_chat_history(target,'Check',null,null,null,false,(first->'messages'->4->>'createdAt')::timestamptz,(first->'messages'->4->>'id')::uuid,5);
  if first->'messages'->4->>'id'=second->'messages'->0->>'id' then raise exception 'History pagination duplicated';end if;
  page:=search_group_chat_history(target,'Check 01');row_id:=(page->'messages'->0->>'id')::uuid;
  if not recall_direct_message(row_id) then raise exception 'Recall fixture failed';end if;
  if jsonb_array_length(search_group_chat_history(target,'Check 01')->'messages')<>0 then raise exception 'Recall leaked into search';end if;
  page:=search_group_chat_history(target,'Check 02');row_id:=(page->'messages'->0->>'id')::uuid;perform hide_chat_message(row_id);
  if jsonb_array_length(search_group_chat_history(target,'Check 02')->'messages')<>0 then raise exception 'Hidden message leaked into search';end if;
  perform set_config('request.jwt.claim.sub',current_setting('peefit.personal_admin'),true);
  if jsonb_array_length(search_group_chat_history(target,'Check 02')->'messages')<>1 then raise exception 'Hide affected peer';end if;
  perform set_config('request.jwt.claim.sub',current_setting('peefit.personal_member'),true);
  if jsonb_array_length(search_group_chat_history(target,'Check')->'messages')<>19 then raise exception 'Member search rejected';end if;
  perform set_config('request.jwt.claim.sub',current_setting('peefit.personal_outsider'),true);
  begin perform search_group_chat_history(target);raise exception 'Outsider history allowed';exception when insufficient_privilege then null;end;
  begin perform update_group_personal_settings(target,'intruder');raise exception 'Outsider settings allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
alter table message_thread_members add column if not exists history_visible_from timestamptz;
update message_thread_members set history_visible_from=now()-interval '5 minutes' where thread_id=current_setting('peefit.personal_target')::uuid and user_id=current_setting('peefit.personal_owner')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('peefit.personal_owner'),true);
do $$
declare target uuid:=current_setting('peefit.personal_target')::uuid;
begin
  if jsonb_array_length(search_group_chat_history(target,'Check')->'messages')<>3 then raise exception 'Membership visibility boundary failed';end if;
  perform clear_chat_history(target);
  if jsonb_array_length(search_group_chat_history(target)->'messages')<>0 then raise exception 'Cleared history leaked';end if;
  if not(get_group_personal_settings(target)->>'pinned')::boolean then raise exception 'Clear changed preference';end if;
  perform set_config('request.jwt.claim.sub',current_setting('peefit.personal_admin'),true);
  if jsonb_array_length(search_group_chat_history(target,'Check')->'messages')<>19 then raise exception 'Clear affected peer';end if;
end $$;
reset role;
select 'PASS group personal settings: alias and account/group isolation, roles, mute queue/dispatch, sender/date/media/cursor search, recall/hide/clear, outsider rejection and future membership boundary; all fixtures rolled back' result;
rollback;

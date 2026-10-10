begin;
do $$
declare owner_id uuid; admin_id uuid; member_id uuid:=gen_random_uuid(); outsider_id uuid:=gen_random_uuid(); target uuid:=gen_random_uuid(); extra uuid;
begin
  select id into owner_id from auth.users order by created_at limit 1;
  select id into admin_id from auth.users where id<>owner_id order by created_at limit 1;
  if admin_id is null then raise exception 'Two existing accounts required'; end if;
  insert into auth.users(id,email,raw_user_meta_data) values(member_id,member_id||'@fixture.invalid','{}'),(outsider_id,outsider_id||'@fixture.invalid','{}');
  insert into profiles(id,full_name,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
    select person,'Directory member',p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p cross join unnest(array[member_id,outsider_id]) person where p.id=owner_id
    on conflict(id) do update set full_name=excluded.full_name;
  insert into message_threads(id,user1_id,thread_type,title,created_by) values(target,owner_id,'group','Directory acceptance',owner_id);
  insert into message_thread_members(thread_id,user_id,role) values(target,owner_id,'owner'),(target,admin_id,'admin'),(target,member_id,'member');
  for i in 1..55 loop
    extra:=gen_random_uuid();insert into auth.users(id,email,raw_user_meta_data) values(extra,extra||'@fixture.invalid','{}');
    insert into profiles(id,full_name,handle,age,gender,height_cm,weight_kg,activity_level,fitness_goal,daily_calorie_goal)
      select extra,'Fixture '||lpad(i::text,2,'0'),'dir_'||left(replace(extra::text,'-',''),20),p.age,p.gender,p.height_cm,p.weight_kg,p.activity_level,p.fitness_goal,p.daily_calorie_goal from profiles p where p.id=owner_id
      on conflict(id) do update set full_name=excluded.full_name,handle=excluded.handle;
    insert into message_thread_members(thread_id,user_id,role) values(target,extra,'member');
  end loop;
  update profiles set full_name='李 Example' where id=extra;
  perform set_config('peefit.directory_target',target::text,true);perform set_config('peefit.directory_owner',owner_id::text,true);perform set_config('peefit.directory_admin',admin_id::text,true);perform set_config('peefit.directory_member',member_id::text,true);perform set_config('peefit.directory_outsider',outsider_id::text,true);
end $$;
set local role authenticated;
do $$
declare target uuid:=current_setting('peefit.directory_target')::uuid; actor text; first_page jsonb; next_page jsonb; found integer; offset_value integer; ids uuid[]; page jsonb;
begin
  foreach actor in array array['owner','admin','member'] loop
    perform set_config('request.jwt.claim.sub',current_setting('peefit.directory_'||actor),true);
    first_page:=get_chat_group_member_page(target,'',0,19);
    if (first_page->>'total')::integer<>58 or jsonb_array_length(first_page->'members')<>19 then raise exception 'Incorrect page count'; end if;
    if first_page->'members'->0->>'role'<>'owner' or first_page->'members'->1->>'role'<>'admin' then raise exception 'Role order incorrect'; end if;
    offset_value:=0;ids:=array[]::uuid[];
    loop
      page:=get_chat_group_member_page(target,'',offset_value,19);
      select ids||array_agg((m->>'id')::uuid) into ids from jsonb_array_elements(page->'members') m;
      exit when page->>'nextOffset' is null;
      offset_value:=(page->>'nextOffset')::integer;
    end loop;
    if cardinality(ids)<>58 or (select count(distinct id) from unnest(ids) id)<>58 then raise exception 'Pagination duplicate or missing'; end if;
    page:=get_chat_group_member_page(target,'Fixture 01',0,40);
    if (page->>'matching')::integer<>1 then raise exception 'Name search failed'; end if;
    page:=get_chat_group_member_page(target,'%',0,40);
    if (page->>'matching')::integer<>0 then raise exception 'Search wildcard escaped isolation'; end if;
    page:=get_chat_group_member_page(target,'李',0,40);
    if (page->>'matching')::integer<>1 then raise exception 'Unicode search failed'; end if;
    page:=get_chat_group_member_page(target,page->'members'->0->>'handle',0,40);
    if (page->>'matching')::integer<>1 then raise exception 'Handle search failed'; end if;
  end loop;
  perform set_config('request.jwt.claim.sub',current_setting('peefit.directory_outsider'),true);
  begin perform get_chat_group_member_page(target,'',0,19);raise exception 'Outsider read accepted';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub','',true);
  begin perform get_chat_group_member_page(target,'',0,19);raise exception 'Missing session accepted';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',current_setting('peefit.directory_owner'),true);
  begin perform get_chat_group_member_page(target,'',-1,19);raise exception 'Invalid page accepted';exception when invalid_parameter_value then null;end;
end $$;
reset role;
select 'PASS group directory: owner/admin/member reads, outsider/session rejection, 58 unique members over four pages, roles, name/handle/Unicode search, literal wildcard and invalid page; fixtures rolled back' result;
rollback;

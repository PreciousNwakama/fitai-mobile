begin;
-- Owner-only fixture setup: preserve an intentionally historical group row.
-- The production insert trigger correctly replaces client timestamps. Disable
-- only that trigger while seeding; restore before authenticated checks. The
-- transaction rolls all setup (including trigger state) back on any failure.
alter table public.messages disable trigger enforce_group_message_access;
alter table public.message_thread_members disable trigger enforce_group_membership;
do $$
declare a uuid; b uuid; target uuid; ids uuid[]; kind text;
begin
  select id into a from auth.users order by created_at limit 1;
  select id into b from auth.users where id<>a order by created_at limit 1;
  if b is null then raise exception 'Two accounts required'; end if;
  perform set_config('peefit.bulk_a',a::text,true);perform set_config('peefit.bulk_b',b::text,true);
  foreach kind in array array['private','group'] loop
    insert into message_threads(user1_id,user2_id,thread_type,created_by)
    values(a,case when kind='private' then b else null end,kind,a)
    on conflict(user1_id,user2_id) do update set last_message_at=now() returning id into target;
    if kind='group' then insert into message_thread_members(thread_id,user_id,role,joined_at,history_visible_from) values(target,a,'owner',now()-interval '1 day',now()-interval '1 day'),(target,b,'member',now()-interval '1 day',now()-interval '1 day'); end if;
    ids:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
    perform set_config('peefit.bulk_'||kind,array_to_json(ids)::text,true);
    for i in 1..6 loop
      insert into messages(id,thread_id,sender_id,receiver_id,content,message_type,created_at,media_url,media_type,location)
      values(ids[i],target,case when i=2 then b else a end,case when kind='group' then null when i=2 then a else b end,'acceptance fixture',case when i=5 then 'voice' when i=6 then 'location' else 'text' end,case when i=4 then now()-interval '5 minutes' else now() end,case when i=5 then 'https://fixture.invalid/note.m4a' else null end,case when i=5 then 'voice' else null end,case when i=6 then jsonb_build_object('latitude',1,'longitude',2) else null end);
    end loop;
  end loop;
  perform set_config('request.jwt.claim.sub',a::text,true);
end $$;
set constraints all immediate;
alter table public.messages enable trigger enforce_group_message_access;
alter table public.message_thread_members enable trigger enforce_group_membership;
set local role authenticated;
do $$
declare ids uuid[]; kind text; affected integer;
begin
  foreach kind in array array['private','group'] loop
    select array_agg(value::uuid) into ids from jsonb_array_elements_text(current_setting('peefit.bulk_'||kind)::jsonb);
    perform hide_chat_message(ids[1]);perform hide_chat_message(ids[2]);
    if exists(select 1 from messages where id in (ids[1],ids[2])) then raise exception 'Hidden messages remain visible to actor'; end if;
    if not recall_direct_message(ids[3]) then raise exception 'Own recent recall rejected'; end if;
    if recall_direct_message(ids[3]) then raise exception 'Repeated recall accepted'; end if;
    if recall_direct_message(ids[4]) then raise exception 'Expired recall accepted'; end if;
    begin
      update messages set recalled_at=now() where id=ids[4];
      get diagnostics affected=row_count;
      if affected<>0 then raise exception 'Direct update bypassed expiry'; end if;
    exception when insufficient_privilege then null; end;
    begin
      update messages set created_at=now() where id=ids[4];
      get diagnostics affected=row_count;
      if affected<>0 then raise exception 'Timestamp rewrite bypassed expiry'; end if;
    exception when insufficient_privilege then null; end;
    if recall_direct_message(ids[2]) then raise exception 'Other sender recall accepted'; end if;
    if not recall_direct_message(ids[5]) or not recall_direct_message(ids[6]) then raise exception 'Voice/location recall rejected'; end if;
  end loop;
end $$;
select set_config('request.jwt.claim.sub',current_setting('peefit.bulk_b'),true);
do $$
declare ids uuid[]; kind text;
begin
  foreach kind in array array['private','group'] loop
    select array_agg(value::uuid) into ids from jsonb_array_elements_text(current_setting('peefit.bulk_'||kind)::jsonb);
    if (select count(*) from messages where id in (ids[1],ids[2]))<>2 then raise exception 'Delete for me affected recipient copies'; end if;
    if not exists(select 1 from messages where id=ids[3] and recalled_at is not null and content is null) then raise exception 'Recipient did not see recall'; end if;
    if not exists(select 1 from messages where id=ids[4] and recalled_at is null) then raise exception 'Expired message changed'; end if;
    if (select count(*) from messages where id in(ids[5],ids[6]) and recalled_at is not null and media_url is null and location is null)<>2 then raise exception 'Recalled voice/location retained content'; end if;
  end loop;
end $$;
select 'PASS: private/group bulk hide isolation, recipient recall, two-minute expiry, ownership and repeated recall rejection; fixtures rolled back' result;
reset role;
rollback;

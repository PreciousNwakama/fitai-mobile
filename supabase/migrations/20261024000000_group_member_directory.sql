begin;
create or replace function public.get_chat_group_member_page(target uuid, search_term text default '', page_offset integer default 0, page_size integer default 40)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare result jsonb; total integer; matching integer; title text;
begin
  if auth.uid() is null or not exists(select 1 from message_thread_members where thread_id=target and user_id=auth.uid())
    or not exists(select 1 from message_threads where id=target and thread_type='group') then
    raise exception 'Conversation unavailable' using errcode='42501';
  end if;
  if page_offset<0 or page_size not between 1 and 100 or length(search_term)>100 then
    raise exception 'Invalid member page' using errcode='22023';
  end if;
  select t.title into title from message_threads t where t.id=target;
  select count(*) into total from message_thread_members where thread_id=target;
  select count(*) into matching from message_thread_members m join profiles p on p.id=m.user_id
    where m.thread_id=target and (trim(search_term)='' or position(lower(trim(search_term)) in lower(coalesce(p.full_name,'')||' '||coalesce(p.handle,'')||' '||coalesce(to_jsonb(m)->>'alias','')))>0);
  select coalesce(jsonb_agg(row.data order by row.rank,row.sort_name,row.id),'[]'::jsonb) into result from (
    select p.id,case m.role when 'owner' then 0 when 'admin' then 1 else 2 end rank,lower(coalesce(nullif(to_jsonb(m)->>'alias',''),p.full_name,p.handle,'')) sort_name,
      jsonb_build_object('id',p.id,'name',p.full_name,'handle',p.handle,'avatarUrl',p.avatar_url,'role',m.role,'alias',to_jsonb(m)->>'alias') data
    from message_thread_members m join profiles p on p.id=m.user_id where m.thread_id=target
      and (trim(search_term)='' or position(lower(trim(search_term)) in lower(coalesce(p.full_name,'')||' '||coalesce(p.handle,'')||' '||coalesce(to_jsonb(m)->>'alias','')))>0)
    order by rank,sort_name,p.id limit page_size offset page_offset
  ) row;
  return jsonb_build_object('title',title,'total',total,'matching',matching,'members',result,
    'nextOffset',case when page_offset+jsonb_array_length(result)<matching then page_offset+jsonb_array_length(result) else null end);
end $$;
revoke all on function public.get_chat_group_member_page(uuid,text,integer,integer) from public;
grant execute on function public.get_chat_group_member_page(uuid,text,integer,integer) to authenticated;
notify pgrst,'reload schema';
commit;

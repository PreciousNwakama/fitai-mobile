create or replace function public.search_own_chat_messages(search_term text,result_limit integer default 30)
returns table(message_id uuid,thread_id uuid,content text,created_at timestamptz)
language sql security definer stable set search_path=public as $$
  select m.id,m.thread_id,m.content,m.created_at from messages m
  left join message_thread_user_state s on s.thread_id=m.thread_id and s.user_id=auth.uid()
  where length(trim(search_term))>=2 and public.is_chat_member(m.thread_id)
    and m.deleted_at is null and m.recalled_at is null and m.content ilike '%'||trim(search_term)||'%'
    and not exists(select 1 from chat_message_hidden h where h.message_id=m.id and h.user_id=auth.uid())
    and (s.cleared_before is null or m.created_at>s.cleared_before)
    and (s.deleted_at is null or m.created_at>s.deleted_at)
  order by m.created_at desc limit least(greatest(result_limit,1),100);
$$;
notify pgrst,'reload schema';

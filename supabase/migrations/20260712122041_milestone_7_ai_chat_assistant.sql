alter table public.chat_history add column if not exists message text;
alter table public.chat_history add column if not exists context_snapshot jsonb;
update public.chat_history
set message = content
where message is null;
alter table public.chat_history alter column message set not null;
create index if not exists chat_history_user_id_created_at_idx on public.chat_history(user_id, created_at);
;

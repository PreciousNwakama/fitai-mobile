alter table public.messages
  add column if not exists shared_post_id uuid references public.community_posts(id) on delete set null;

alter table public.messages drop constraint if exists messages_message_type_check;
alter table public.messages add constraint messages_message_type_check
  check (message_type in ('text', 'image', 'video', 'location', 'shared_post'));

create index if not exists messages_shared_post_id_idx on public.messages(shared_post_id);

alter table public.community_stories
  add column if not exists shared_post_id uuid references public.community_posts(id) on delete set null;
alter table public.community_stories alter column media_url drop not null;
create index if not exists community_stories_shared_post_id_idx on public.community_stories(shared_post_id);

create or replace function public.validate_shared_post_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.community_posts;
begin
  if new.shared_post_id is null then return new; end if;
  select * into target from public.community_posts where id = new.shared_post_id;
  if target.id is null or not public.can_view_content(target.user_id, target.audience_scope, 'post', target.id, new.sender_id) then
    raise exception 'Shared post is unavailable';
  end if;
  new.message_type := 'shared_post';
  return new;
end;
$$;

revoke all on function public.validate_shared_post_message() from public;

drop trigger if exists validate_shared_post_message_trigger on public.messages;
create trigger validate_shared_post_message_trigger
before insert or update of shared_post_id on public.messages
for each row execute function public.validate_shared_post_message();

create or replace function public.validate_shared_post_story()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.community_posts;
begin
  if new.shared_post_id is null then return new; end if;
  select * into target from public.community_posts where id = new.shared_post_id;
  if target.id is null or not public.can_view_content(target.user_id, target.audience_scope, 'post', target.id, new.user_id) then
    raise exception 'Shared post is unavailable';
  end if;
  return new;
end;
$$;

revoke all on function public.validate_shared_post_story() from public;

drop trigger if exists validate_shared_post_story_trigger on public.community_stories;
create trigger validate_shared_post_story_trigger
before insert or update of shared_post_id on public.community_stories
for each row execute function public.validate_shared_post_story();

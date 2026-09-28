-- Structured, static location pins for authorized direct and group conversations.

alter table public.messages
  add column if not exists message_type text not null default 'text',
  add column if not exists location jsonb,
  add column if not exists deleted_at timestamptz;

alter table public.messages drop constraint if exists messages_message_type_check;
alter table public.messages add constraint messages_message_type_check
  check (message_type in ('text', 'image', 'video', 'location'));

alter table public.messages drop constraint if exists messages_location_shape_check;
alter table public.messages add constraint messages_location_shape_check check (
  message_type <> 'location'
  or (
    location is not null
    and jsonb_typeof(location -> 'latitude') = 'number'
    and jsonb_typeof(location -> 'longitude') = 'number'
    and (location ->> 'latitude')::double precision between -90 and 90
    and (location ->> 'longitude')::double precision between -180 and 180
  )
);

alter table public.messages drop constraint if exists messages_content_or_media;
alter table public.messages add constraint messages_content_or_media
  check (content is not null or media_url is not null or location is not null);

create index if not exists messages_location_type_idx
  on public.messages(thread_id, created_at desc) where message_type = 'location';

-- Existing notification triggers emit generic message copy and never serialize this JSON.
create or replace function public.notify_direct_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare actor_name text;
begin
  if new.receiver_id is null then return new; end if;
  select coalesce(full_name, 'Someone') into actor_name from public.profiles where id = new.sender_id;
  perform public.create_social_notification(
    new.receiver_id, new.sender_id, 'message', new.thread_id::text,
    'New message',
    case when new.message_type = 'location' then actor_name || ' shared a location.' else actor_name || ' sent you a message.' end
  );
  return new;
end;
$$;

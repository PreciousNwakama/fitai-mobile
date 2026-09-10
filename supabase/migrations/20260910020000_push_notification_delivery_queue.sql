-- Queue notification events for reliable Expo push delivery.
create table if not exists public.notification_delivery_queue (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null unique references public.notifications(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed')),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists notification_delivery_queue_pending_idx on public.notification_delivery_queue(status, created_at) where status in ('pending', 'failed');
alter table public.notification_delivery_queue enable row level security;

create or replace function public.enqueue_notification_delivery() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notification_delivery_queue(notification_id) values (new.id) on conflict (notification_id) do nothing;
  return new;
end; $$;
drop trigger if exists notification_delivery_enqueue on public.notifications;
create trigger notification_delivery_enqueue after insert on public.notifications for each row execute function public.enqueue_notification_delivery();

begin;
create table if not exists public.channels (
  id text primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check(length(trim(title)) between 1 and 100),
  handle text not null unique,
  description text not null default '',
  category text not null default 'Wellness',
  visibility text not null default 'open' check(visibility in ('open','approval','private')),
  requires_approval boolean not null default false,
  comments_enabled boolean not null default true,
  reactions_enabled boolean not null default true,
  cover_image text, avatar_image text,
  member_count integer not null default 1,
  post_count integer not null default 0,
  engagement_score integer not null default 0,
  is_verified boolean not null default false,
  educator_status text not null default 'starter',
  created_at timestamptz not null default now()
);
create unique index if not exists channels_handle_lower_idx on public.channels(lower(handle));
create table if not exists public.channel_members (
  channel_id text not null references public.channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(channel_id,user_id)
);
create table if not exists public.channel_posts (
  id text primary key,
  channel_id text not null references public.channels(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  media_urls text[],
  post_type text not null default 'text',
  pinned boolean not null default false,
  comments_enabled boolean not null default true,
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.channel_join_requests (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null references public.channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text, reason text not null default '',
  status text not null default 'pending' check(status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  unique(channel_id,user_id)
);
create or replace function public.can_read_channel(target text)
returns boolean language sql security definer stable set search_path=public as $$
  select auth.uid() is not null and exists(select 1 from channels c where c.id=target and
    (c.visibility<>'private' or c.owner_id=auth.uid() or exists(select 1 from channel_members m where m.channel_id=c.id and m.user_id=auth.uid())));
$$;
revoke all on function public.can_read_channel(text) from public;
grant execute on function public.can_read_channel(text) to authenticated;
alter table public.channels enable row level security;
alter table public.channel_members enable row level security;
alter table public.channel_posts enable row level security;
alter table public.channel_join_requests enable row level security;
create policy "Read accessible channels" on public.channels for select to authenticated using(public.can_read_channel(id));
create policy "Create own channel" on public.channels for insert to authenticated with check(owner_id=auth.uid() and not is_verified and member_count=1 and post_count=0 and engagement_score=0 and educator_status='starter');
create policy "Read own membership" on public.channel_members for select to authenticated using(user_id=auth.uid());
create policy "Join open channel" on public.channel_members for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from channels c where c.id=channel_id and (c.owner_id=auth.uid() or (c.visibility='open' and not c.requires_approval))));
create policy "Leave own channel" on public.channel_members for delete to authenticated using(user_id=auth.uid());
create policy "Read accessible channel posts" on public.channel_posts for select to authenticated using(public.can_read_channel(channel_id));
create policy "Owner publishes channel posts" on public.channel_posts for insert to authenticated with check(author_id=auth.uid() and exists(select 1 from channels c where c.id=channel_id and c.owner_id=auth.uid()));
create policy "Owner updates channel posts" on public.channel_posts for update to authenticated using(exists(select 1 from channels c where c.id=channel_id and c.owner_id=auth.uid())) with check(author_id=auth.uid() and exists(select 1 from channels c where c.id=channel_id and c.owner_id=auth.uid()));
create policy "Owner deletes channel posts" on public.channel_posts for delete to authenticated using(exists(select 1 from channels c where c.id=channel_id and c.owner_id=auth.uid()));
create policy "Request channel access" on public.channel_join_requests for insert to authenticated with check(user_id=auth.uid() and public.can_read_channel(channel_id) and status='pending');
create policy "Read own or owned channel requests" on public.channel_join_requests for select to authenticated using(user_id=auth.uid() or exists(select 1 from channels c where c.id=channel_id and c.owner_id=auth.uid()));
grant select,insert on public.channels to authenticated;
grant select,insert,delete on public.channel_members to authenticated;
grant select,insert,update,delete on public.channel_posts to authenticated;
grant select,insert on public.channel_join_requests to authenticated;
notify pgrst,'reload schema';
commit;

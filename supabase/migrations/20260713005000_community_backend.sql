alter table public.profiles
  add column if not exists avatar_url text;

alter table public.community_posts
  drop constraint if exists community_posts_post_type_check;

alter table public.community_posts
  add constraint community_posts_post_type_check
  check (post_type in ('recipe', 'workout_update', 'nutrition_tip', 'general', 'motivation'));

alter table public.community_posts
  drop constraint if exists community_posts_category_check;

alter table public.community_posts
  add constraint community_posts_category_check
  check (category in ('recipes', 'workouts', 'nutrition', 'motivation', 'general'));

create index if not exists idx_community_posts_created_at
  on public.community_posts(created_at desc);

create index if not exists idx_community_comments_post_id
  on public.community_comments(post_id, created_at desc);

create index if not exists idx_community_likes_post_id
  on public.community_likes(post_id);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if to_regclass('public.community_posts') is not null
      and not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'community_posts'
      ) then
      alter publication supabase_realtime add table public.community_posts;
    end if;

    if to_regclass('public.community_comments') is not null
      and not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'community_comments'
      ) then
      alter publication supabase_realtime add table public.community_comments;
    end if;

    if to_regclass('public.community_likes') is not null
      and not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'community_likes'
      ) then
      alter publication supabase_realtime add table public.community_likes;
    end if;
  end if;
exception
  when duplicate_object then null;
end $$;

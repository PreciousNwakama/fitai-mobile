alter table public.profiles add column if not exists goal_weight_kg numeric;

create index if not exists idx_food_logs_user_id_logged_at
  on public.food_logs(user_id, logged_at desc);

create index if not exists idx_workout_logs_user_id_logged_at
  on public.workout_logs(user_id, logged_at desc);

create index if not exists idx_body_reports_user_id_created_at
  on public.body_reports(user_id, created_at desc);

do $$
declare
  target_table text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach target_table in array array[
      'profiles',
      'foods',
      'food_logs',
      'recent_foods',
      'favorite_foods',
      'saved_meals',
      'daily_summaries',
      'water_logs',
      'workout_logs',
      'chat_history',
      'body_reports',
      'calendar_events',
      'community_posts',
      'community_comments',
      'community_likes',
      'user_subscriptions',
      'daily_steps'
    ]
    loop
      if to_regclass(format('public.%I', target_table)) is not null
        and not exists (
          select 1
          from pg_publication_tables
          where pubname = 'supabase_realtime'
            and schemaname = 'public'
            and tablename = target_table
        ) then
        execute format('alter publication supabase_realtime add table public.%I', target_table);
      end if;
    end loop;
  end if;
exception
  when duplicate_object then null;
end $$;

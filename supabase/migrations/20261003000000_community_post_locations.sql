alter table public.community_posts
  add column if not exists location jsonb;

alter table public.community_posts drop constraint if exists community_posts_location_shape;
alter table public.community_posts add constraint community_posts_location_shape check (
  location is null or (
    jsonb_typeof(location) = 'object'
    and location ? 'latitude'
    and location ? 'longitude'
    and (location->>'latitude')::double precision between -90 and 90
    and (location->>'longitude')::double precision between -180 and 180
  )
);

UPDATE public.exercises
SET media_id = NULLIF(
  regexp_replace(
    COALESCE(media_id, split_part(regexp_replace(COALESCE(gif_url, ''), '^.*/', ''), '.', 1)),
    '^[0-9]+-',
    ''
  ),
  ''
)
WHERE media_id IS NULL
  OR media_id = '';

UPDATE public.exercises
SET gif_url = 'https://static.exercisedb.dev/media/' || media_id || '.gif'
WHERE media_id IS NOT NULL
  AND media_id <> ''
  AND gif_url IS DISTINCT FROM 'https://static.exercisedb.dev/media/' || media_id || '.gif';

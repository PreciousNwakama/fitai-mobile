# Screenshot repair round 2, milestone 7: story likes and private replies

Another person's current story frame now has a heart and Reply privately field.
Likes use absolute desired-state writes, serialize rapid taps and persist one row
per viewer/frame. Viewers see their own heart state; only the owner receives a
like count. Engagement refreshes on foregrounding and every 15 seconds while the
frame is open. Existing audience, expiry and blocked-account rules are checked
on the server before likes/replies are accepted.

Reply drafts are account/frame scoped and persist their text, stable request ID
and server-resolved destination. Replies use the shared durable conversation
queue and ordinary message notifications. A failed accepted reply keeps its
payload locked for Retry or Discard; retry does not create a fresh message ID.
The composer clears only on observed server confirmation. Typing, keyboard use
and submission pause progression. Keyboard dismissal resumes an empty reply;
hold-to-pause, photo/video completion and native-player lifecycle behavior remain.

Migration 20261107000000 adds likes, a typed story_reply_id on messages and
authenticated engagement/destination/send/context RPCs. The server derives the
recipient from the story owner and verifies the expected conversation. A trigger
also rejects forged story references/recipients through direct message inserts.
Idempotent replay of a confirmed request works after expiry. The UUID reference
survives deletion without retaining a permanent copy of story media/captions.
Chat shows an authorized photo/video story label, then Story unavailable after
expiry/deletion/restriction. Confirmed reply text remains in the conversation.

New shared-post stories no longer generate Shared a post as a caption. The viewer
hides that exact legacy caption only for shared-post stories, retaining other
captions and View post. This uses the existing generated literal because old
records have no separate generated-caption marker. Styling, five bottom tabs,
stored posts/stories and hidden voice-recording controls remain unchanged.

Deployed policies, constraints and notification triggers were inspected first.
The migration plus authorization fixture passed in a rolled-back transaction;
the migration was then applied and recorded. The fixture passed again against
deployed functions, rolling back temporary users, profiles, threads, messages,
notifications, likes and stories. It checks owner-only counts, like/unlike/replay,
recipient selection, wrong-thread/direct forged references, self/blocked/restricted/
expired denial, duplicate replies, ordinary notification creation, deleted/expired
quotes, retained text, account spoofing and anonymous denial.

Passed TypeScript, both translation audits (649 chat keys, 11 languages), new
production story UI/service tests, story playback/batch/composer regressions, 54
chat reliability scenarios, forwarding queues, shared queue lifecycle, retained
audio implementation, hidden recording and private profile-menu tests. New UI
checks cover like serialization, draft retention, stable retry IDs, keyboard
pause/resume, expiry/unmount cleanup and quote replacement. Existing translation
warnings remain: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133,
tr 134, zh 132.

Phone acceptance still requires a separately approved replacement APK: with two
accounts, like individual frames, verify owner count privacy, send/retry a reply,
receive the correct chat reference and notification, reopen after expiry/deletion,
and test keyboard, larger text, mobile data and interrupted connectivity. Database
notification fixtures do not prove device push delivery. No APK was built and
milestone 8 has not started.

# Milestone 3 — durable publication queue

HUB posts, channel posts and stories accept publication into account-scoped local
records before closing their composers. HUB/channel media are copied into document
storage first; stories reuse durable source/batch storage. Staging/storage failures
keep composer content. A root lifecycle hook discovers records at startup and on
foreground, independently of screen mounts. Jobs run serially to avoid competing
native encoders/transfers. Android uninterrupted background execution is not promised.

The job interface stores version, owner, stable ID, destination/payload, creation
time, stage, progress and safe failure code. Each record has its own
`peefit:publication:v1:{owner}:{id}` key. Existing post-attempt, channel draft and
story records are preserved. HUB publication accepts an explicit publication ID and
expected owner, reusing the milestone-1 idempotent RPC and stable upload paths.
Channel publication avoids overwriting a newly edited draft. Story storage now has
per-batch records; its composer pointer detaches only after queue persistence.
Completing an earlier batch cannot clear a later composer or its media.

A compact strip on HUB/channel screens shows preparation, upload, publication,
confirmation or failure. Tapping opens the job list with captions, media viewers,
retry/cancel and confirmed-result dismissal. New status copy covers all 11 languages.
Cancellation stops unfinished work and retains retry data; publication already
committing is reconciled rather than presented as cancelled. Closing the list has
no effect on processing. Sent is shown only after server confirmation. Lost local
queue-write acknowledgments are read back before rejecting acceptance.

HUB result events merge confirmed posts/stories without clearing content or starting
a full-screen refresh. Channel results refresh its page silently. Account switches
hide old records immediately, abort unfinished work and verify the expected owner
before server publication. Failed/cancelled records stay actionable; restart resumes
interrupted records with their original IDs. Confirmed jobs can be dismissed, releasing
their queue media; queued/failed media is not silently discarded.

Passed TypeScript, both translation audits and production queue tests for mixed-media
retention, disk failure, lost local/server acknowledgments, restart, stable retry,
channel/story dispatch, account isolation, pre-accept cancellation and the committing
boundary. Passed post-composer, story composer/batch/playback, channel publication,
mixed-post and post publication regressions. Story tests specifically verify that a
queued batch publishes while a newer composer remains intact. Native/network/storage
transfers are mocked in queue tests; no physical phone result is implied.

Existing translation warnings unchanged: de152, es8, fr145, hi133, it151, ko133,
pl138, ru133, tr134, zh132. No backend migration or permission changes. No APK built.

Phone acceptance remains pending on the replacement APK: enqueue mixed HUB/channel
posts and stories, continue navigation, review/retry failed selections, restart during
preparation/upload/publication, switch accounts and test offline/mobile-data recovery.
Verify actual recipient access/playback and exactly one server publication. Check
safe areas, keyboard and larger text. Pending jobs are resumable in the foreground;
this does not guarantee Android will keep executing after background suspension.
Milestone 4 has not started.

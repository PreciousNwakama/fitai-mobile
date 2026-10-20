# Screenshot repair round 2, milestone 6: destination forwarding queues

Forwarding now hands messages to the same durable account/conversation queues as
direct sending. Each source/destination pair keeps its own stable message ID.
The picker waits for queue acceptance rather than delivery. One destination opens
that conversation; several return to Chats. Destination bubbles show preparation,
upload, failed and server-confirmed states; inbox previews use the queue status.
Chats also exposes unfinished destinations, links, Retry and Cancel unfinished.
Unresolved destination creation is retained as a failed batch job for retry.

Conversation queues now have a shared owner independent of a mounted screen.
Closing the picker/chat leaves foreground work running. Startup and foreground
resume account-scoped outboxes and forwarding manifests. A legacy forwarding
batch migrates without changing its existing IDs or confirmed deliveries. There
is one controller/writer per account/thread. Account changes/sign-out stop those
controllers and abort preparation/uploads; old-account callbacks cannot restart
them. Inactive background queues do not mark incoming messages as read. Idle,
empty controllers are retired; no Android background-service guarantee is made.

Forward preparation rechecks source access/recall, downloads authorized source
media, stages destination-owned files and persists those paths before upload.
Ordered albums keep one caption and full video preparation remains unchanged.
Prepared files survive retry. Existing committed-send lookup handles a lost
acknowledgement before touching source media. Cancellation is persisted first,
stops unqueued jobs and aborts active preparation/uploads. A publication already
committing finishes/reconciles instead of being presented as cancelled; confirmed
messages are preserved. Failed or cancelled jobs never reuse a different ID.

Chat modals now use actual safe-area insets at the top and bottom, putting the
Forward button above Android navigation controls. New-chat sheets render one
heading. Forwarding has readable placeholder text, selected-row outlines/checks,
canonical avatars, scrollable recipients and 48-point controls. Saved-list screens
use Send to several, Saved recipient lists, Save recipient list, and the helper
“Each person receives a separate private message.” New copy covers 11 languages.

Passed TypeScript and both translation audits (638 chat keys). New production-code
tests cover queue ownership/lifecycle, restart discovery, account/sign-out guards,
background read isolation, safe-area/header rendering, single/multiple destination
navigation, durable batch acceptance, per-pair IDs, mixed media/caption preparation,
legacy migration, partial failure, retry, cancellation and recalled-source denial.
The reliability suite now passes 54 scenarios. Existing forwarding, destination,
inbox, group cleanup, hidden recording and private profile-menu tests also passed.

No server schema/policy changes were needed. Existing deployed forwarding
authorization fixtures passed and rolled back: authenticated private destination,
ordered album/one caption, destination media access, source history/media isolation
and rejection of source-path reuse. These are server/fixture checks, not actual
phone transfer or UI acceptance. Existing translation warnings remain unchanged:
de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.

Phone acceptance awaits a separately approved replacement APK: forward text,
photos, full videos, locations and shared posts to private/group destinations;
leave the picker, inspect destination/inbox progress, interrupt/restart/retry,
cancel unfinished sends and verify confirmed messages remain. Test both Android
navigation modes, keyboard, large text and two accounts. Installed APK is unchanged;
no APK was built. Milestone 7 has not started.

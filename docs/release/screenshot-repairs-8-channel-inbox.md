# Screenshot repairs milestone 8: channel inbox and bulk read

Channels now starts with the HUB tabs and a compact channel heading, labelled
search and a channel-specific plus menu. Stories and general publishing controls
are hidden only while Channels is selected. Switching there resets the previous
feed scroll position. Search retains the existing My channels / Discover directory.
Create channel moved into the plus menu; the previous Create / Browse buttons are
removed. The five bottom tabs and existing content remain unchanged.

The inbox loads joined channels in 30-item pages, using exact timestamp / ID
cursors and deduplicating overlapping responses. Photos reuse authorized signed
reads; one unavailable photo falls back without hiding the channel. Rows and the
Channels tab show server-derived unread post counts. Focus, foreground, reconnect,
pull-to-refresh and realtime changes refresh the inbox. Account changes immediately
hide prior rows and selections and invalidate pending page responses.

Select channels, Select all, Mark selected as read and Mark all as read are
implemented. Select all is server-scoped, including channels beyond the loaded
page; deselection becomes an exclusion. There are no bulk leave or delete actions.
Partial authorization failures keep unresolved IDs selected. Network retries keep
the same operation ID so a lost acknowledgement cannot consume newer publications.

Before changes, deployed channel schema, policies and management interfaces were
inspected. No existing account read-state interface was available. Migration
`20261105000000_channel_inbox_read_state.sql` adds private read watermarks and
operation receipts, authenticated pagination/count/read RPCs and realtime read-state
updates. Clients have no direct write grants to the new tables. Publications receive
an immutable server order under the same channel row lock used by bulk read. This
keeps later posts unread even if their display timestamp is backdated. Existing
posts are backfilled without replaying publication UPDATE triggers or notifications.
Opening a channel captures its boundary before fetching the feed; successful fetch
marks only through that boundary. Read failures show a retry control.

The migration and fixtures first passed in a rolled-back transaction, then the
migration was applied and recorded in migration history through the linked database
query API. Deployed rolled-back fixtures passed for owner, moderator, member and
nonmember: 42-channel bulk read beyond pagination, exclusions, account isolation,
direct-write denial, inaccessible targets, later/backdated publications, immutable
order, observed-view boundaries and lost-ack replay. Existing management and
discovery/notification authorization fixtures passed after deployment. Fixture
content was rolled back; existing user content and bookmarks were preserved.

Source checks passed: TypeScript, both translation audits and 12 channel/HUB
regression scripts, including new production inbox service/component tests. Tests
cover pagination, per-photo failure, account guards, distinct realtime instances
with callback registration before subscription, cleanup, menu navigation,
selection/exclusions, retained partial failures and stable retry IDs. New copy is
present in all 11 languages. Existing translation warnings remain unchanged:
de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.

Phone verification is pending a separately approved milestone 9 APK. Installed
1.0.7 does not contain this UI. Required phone checks include selection across
pages, read-state persistence after restart, two-account isolation, new posts
arriving during read actions, offline/lost-response retry, Android menu dismissal,
small screens, larger text and screen-reader labels. The SQL fixtures exercise
publication ordering and replay sequentially; simultaneous device publication/read
races have not been claimed as phone verified. No APK was built in milestone 8.

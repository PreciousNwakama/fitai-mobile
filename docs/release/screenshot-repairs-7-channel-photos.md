# Screenshot repairs milestone 7 — channel profile photos

Create and owner-edit forms now provide photo picking/cropping, preview, replacement
and Clear. The selection is copied into account-private app storage and retained
with the form after failure. Saving is blocked while selection is being prepared.
Creation uses a stable channel identifier; lost upload/creation acknowledgements reuse
the same object/channel instead of duplicating them. Existing channel photos are
preserved. New channels without a photo use a consistent book icon instead of a
fabricated stock avatar.

Photos upload through the existing native streaming uploader to the private
`channel-photos` bucket (JPG/PNG/WebP, 10 MiB). The format/limit hint covers all 11
languages. Channels persist storage references, never local device URIs. Lists,
directory, detail and dashboard resolve authorized short-lived signed reads and use
the shared fallback if a photo is absent or temporarily unavailable.

Backend inspection covered channel columns, channel/storage policies and the deployed
dashboard/settings functions before changes. Migration
`20261104000000_channel_photos.sql` was applied through the Management API after a
rolled-back migration/authorization fixture passed. It adds private storage policies,
owner-only photo mutation, photo reference validation and the dashboard image field.
Existing HTTPS images remain compatible; moderators and members cannot change photos.
Unattached/replaced storage objects are retained privately; existing files are not
deleted. Signed reads expire after ten minutes.

The CLI migration-history repair connection reset. The applied version/name/statements
were instead recorded through the authenticated database query API and verified in
`supabase_migrations.schema_migrations`.

Passed TypeScript, both translation audits and 11 channel/HUB regression suites,
including new production photo-service tests and create/edit selection-retention and
save-during-selection guards. Deployed rolled-back photo fixtures passed owner,
moderator, member and nonmember checks, private bucket/limit, creation/update/clear,
missing/local URI rejection and legacy preservation. Existing channel management
authorization fixtures also passed after deployment. No real user content was changed
by acceptance fixtures.

Existing translation warnings remain: de 152, es 8, fr 145, hi 133, it 151, ko 133,
pl 138, ru 133, tr 134, zh 132.

Phone acceptance remains pending on a separately approved replacement APK: gallery
selection/cropping, create/change/clear, upload failure/retry, reload and second-account
display, private-channel denial and matching photos across surfaces. Installed APK
1.0.7 does not contain this UI. Source/server checks do not constitute phone verification.

# Image 8: missing photos after publication

## Findings

The previous client inserted a post before registering its private media and audience members. Realtime readers could see that intermediate state. Feed signing failures then silently removed attachments, and profile RPC failures silently produced generic authors. A successful publication followed by a failed feed refresh was also presented as a failed publication.

Read-only production checks found seven stored `storage://community-media/` references, all with existing objects and mappings. This does not identify the specific phone request or prove its network timing. No existing posts or objects were deleted or changed during diagnosis.

## Changes

- `publish_community_post` publishes post, audience members and media mappings in one database transaction, preserving existing RLS through invoker security. It checks the ten-item limit, owner paths and uploaded-object existence. Failure rolls back the entire publication.
- Feed resolution preserves attachment count/order and storage paths when signed URLs fail. Individual attachments show a translated Retry state instead of disappearing. Retry obtains a fresh protected URL; it does not make the bucket public.
- Confirmed publications retain their author name and media when a subsequent feed refresh fails. The HUB retains previous feed rows only while that refresh is pending, and stale refreshes cannot overwrite the publication. Own-profile avatar fallback uses account ID rather than the display name.
- Public profile request errors preserve the previous feed through its normal refresh error state instead of replacing all identities with generic names.
- Definite server rejection cleans uploaded files. An uncertain network acknowledgement does not delete files that may belong to a committed post.

The migration was applied to the linked backend and recorded as `20261017000000`.

## Validation

Passed TypeScript, translation audits (existing general warnings unchanged), online Expo dependency compatibility, post-publication regressions, ten-item upload-batch regressions, nine native upload/error regressions, and all 18 integration smoke checks.

`scripts/post-publication-acceptance.sql` passed against the linked database using transaction-rolled-back fixtures: ten ordered attachments, complete media mappings, owner storage access, rejection of eleven attachments, rejection of foreign paths, rejection of missing objects, and no surviving text-only row after rejection. Fixture storage metadata was rolled back; no physical upload/device test is claimed.

Phone acceptance remains pending: publish five photos and verify all five immediately and after restarting; publish ten mixed attachments; confirm author name/avatar; retry a failed attachment; interrupt connectivity during publication and verify the draft/feed behavior. These client changes require a replacement APK. No APK or OTA was created in this milestone. Image 9 remains unstarted.

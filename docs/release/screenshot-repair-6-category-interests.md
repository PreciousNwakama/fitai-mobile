# Screenshot repair 6: explain and manage category interests

## Implemented

Feed explanations now name the active filter or the actual following, friend, repost, explicitly Interested post, saved category interest or saved author-interest reason. Category names are localized. The fallback says the post is available in the viewer's feed, without claiming a privately scoped post is public.

Manage interests is available from the explanation dialog, post options, Me's Tools area and Settings. The new native screen lists categories inferred from the account's saved Interested feedback. Removing a category requires confirmation and deletes only that account's positive feedback rows for that category. Other categories, Not interested choices and other accounts' records remain intact. Pending and failed removal retain the displayed category; errors offer retry. Loading/removal callbacks guard against stale screen/account state. HUB refreshes on focus so returning from management loads the updated ranking.

The deployed feedback trigger was inspected before changes: it already derives author/category from the actual post and checks visibility. The client now also reads the accessible post's author/category before submitting feedback, instead of sending placeholder metadata. New list/remove calls verify the authenticated account and explicitly filter by user/category/signal. Existing database RLS and the authoritative trigger remain unchanged; no migration was needed.

Sixteen new copy keys cover all 11 supported languages. The localization audit includes the new screen/explanation utility and tests their category/author interpolation.

## Passed checks

- TypeScript and translation audits: 11 languages, 490 copy keys, all new copy/interpolation passes. Ten pre-existing general translation warning summaries are unchanged.
- Production service/feed regressions: actual post metadata, account mismatch rejection, failed deletion retention, positive-only removal, unrelated/negative/other-account preservation, changed ranking after category removal, and filter/follow/friend/repost/category/author/explicit-interest reason variants.
- Production screen regression: confirmation before deletion, category retained until server success, failure recovery/unlocking, successful removal and stale confirmation blocked after account switch.
- Existing post publication, rendered composer recovery, mixed-media integration/composer and comment-like regressions pass.
- Strict integration smoke: 18 passes, zero warnings/failures.
- Rolled-back deployed SQL acceptance with two existing account identities: trigger derives actual category/author; RLS prevents cross-account reads/deletes; category-positive removal preserves negative feedback, unrelated categories and another account's interest. Fixture posts/feedback are rolled back.

## Pending phone acceptance

No APK or OTA was built. A replacement APK requires separate approval. On that build, mark posts from different categories Interested, open management through each entry point, remove one category, reopen to verify persistence and return to HUB to inspect ranking/explanations. Check Not interested remains effective, repeat under a second account, exercise network failure/retry and inspect smaller screens, language switching and accessibility. These checks are not yet phone-verified.

Item 7 has not started. Stop after commit/push and wait for feedback.

# Profile cleanup milestone 1

Source changes simplify member and creator profiles to Posts and About. Saved is hidden until milestone 2; the temporary profile bookmark control and automatic liked/saved selections are removed. Existing HUB bookmarks and stored content are unchanged. Posts and reposts still load through authenticated database queries and existing authorization policies.

Profile loading now rejects stale results after changing profiles/accounts, clears old previews and reactions, reports failed post/repost queries, and offers Retry. New navigation, empty and error copy covers all eleven languages. About content polishing and persisted profile likes remain scheduled for later milestones.

Validation: TypeScript, both translation audits, mixed-media publication/composer regressions, and strict integration smoke (18 checks). Existing app-wide translation warnings remain unchanged. No database migration or APK build is included.

Phone acceptance is pending: check own/member/creator profiles, Posts/About selection, empty/unavailable/retry states, account switching, long names and larger text; open authorized posts/reposts and confirm existing profile actions. Confirm no Saved or removed creator tabs and no fabricated reactions. A replacement APK requires separate approval.

Stop after this milestone is committed and pushed; milestone 2 requires approval.

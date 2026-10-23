# Group discovery milestone 2: Find people

HUB → plus → Find people opens one native search field for names and @usernames. Results show the shared avatar, full name and handle; selecting a row opens the existing UserProfile route. Five bottom tabs remain unchanged. Scan QR / My QR are deferred to milestone 3.

Search starts after two characters and a 300 ms debounce. New queries abort the previous request; account/query scope guards reject stale responses and hide previous-account results. Clear, loading, empty, retry and explicit Load more controls are included. A failed next page preserves already loaded rows and retries that offset. Pagination resets for account/query changes. New copy covers all 11 languages.

## Server

Inspected the deployed search_chat_directory implementation, related table policies and execute grants before changes. The existing directory remains unchanged. Additive migration 20261110000000_people_search is deployed and recorded in migration history.

search_peefit_people returns 30 deterministic rows per offset, ranking exact handles, other handle matches, then name matches. It uses literal matching rather than SQL wildcard interpretation. Results exclude the caller, two-way chat blocks and social blocks. Nonpublic profiles require an existing relationship or private conversation, matching the existing directory's access model. Only public profile identity fields are returned. Anonymous execute is explicitly revoked and an authenticated account is required inside the function. Profile opening retains the existing independent profile authorization checks.

Offset pagination deduplicates displayed IDs; concurrent profile edits can shift later pages. A fresh query searches the current server data. No persistent local search cache is added.

## Verification

- TypeScript and both translation audits passed; English-match warnings unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
- scripts/test-people-search.js: production screen/service debounce, abort, stale query/account responses, pagination/retry, result navigation, RPC payload, HUB entry passed.
- scripts/people-search-authorization.sql: predeployment transaction including migration rolled back successfully; deployed fixture rerun rolled back successfully. Covers name/handle matching, @ normalization, exact-handle rank, two pages (37 visible fixtures), unrelated private profiles, related private profiles, both chat-block directions, social blocks, short/wildcard queries, missing account and anonymous grants. No fixtures retained.
- Existing group-notice and chat-header regression checks passed.
- Phone acceptance pending: two real accounts, name/username search, similar names, network failure/retry, account switching, larger text/keyboard and profile opening on a replacement APK. No APK built in this milestone.

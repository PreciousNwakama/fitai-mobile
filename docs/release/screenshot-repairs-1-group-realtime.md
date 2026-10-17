# Screenshot repairs milestone 1 — Group Info realtime

The installed Supabase realtime SDK reproduces the reported exception when a
second subscriber adds postgres callbacks to the same already-subscribed topic.
Group management, member pages, conversation rosters and root revocation listeners
now allocate a unique topic per effect lifetime. Each instance registers callbacks
before subscribing and removes only its own channel. Rapid reopening cannot reuse
a channel whose asynchronous removal is still pending.

Existing active/generation guards reject callbacks and requests after cleanup or
account changes. Management and member pages refresh after reconnection; member
pages retain loaded data and expose the existing localized Retry UI on channel
errors/timeouts. Foreground, focus and polling recovery remain available.

Source validation passed: TypeScript; both translation audits; installed-SDK
collision/concurrent mount/remount/cleanup/account isolation fixture; Group Info,
conversation, management, personal settings, history, invitation and notification
dispatcher regression suites. Existing translation warnings remain unchanged:
de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
No new copy, backend migrations or permission changes.

The SDK fixture uses real channel caching, registration and subscribe lifecycle,
with socket connection disabled; it is not a live-server or phone verification.
Pending on a separately approved replacement APK: repeated name/three-dot entry,
member/management navigation, network reconnect, account switching and confirmation
that updates are not duplicated. Installed APK 1.0.7 does not contain this repair.

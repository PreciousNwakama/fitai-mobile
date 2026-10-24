# Compact group messages and sender identity

Group conversations now show sender avatars on every message, including the signed-in member's own and queued messages. Received identities sit on the left; sent identities sit on the right. Names appear above bubbles, respecting the existing show-nicknames preference and group aliases. Avatar fallback is seeded from the actual profile name, not an alias. Own identity uses the current account's profile, with a guard against stale profile data after account switching; removing a photo does not revive an old roster photo.

Per-message group dots are removed. Long-pressing the bubble, attachment, location card, shared-post card or sender avatar opens the existing message actions. Tapping the avatar opens the sender's authorized profile. The avatar provides an accessibility long-press action as an alternative to the gesture. Existing private message action buttons remain available. Failed outgoing messages retain tap-to-retry behavior; pending messages do not gain inappropriate server actions.

Channel feed posts now have a consistent author avatar/name row with the shared photo/fruit fallback. Their per-post dots move to long-press actions on the card, text or avatar, and the avatar exposes the accessible action. Existing ChannelPostInteractions still owns authorization and actions. Post text tap still opens the post.

Chat body text is 13/18 instead of 14/20; bubble padding is 9 horizontal and 6 vertical instead of 10/8. Channel post body text uses 13/18 regular weight. Font scaling stays enabled and message height is unrestricted. Media size, full content, delivery indicators, cream/purple styling and the five bottom tabs are preserved. No backend changes or new copy: existing translated action labels are reused in all 11 languages.

## Verification

- TypeScript and both translation audits passed; existing English-match warnings unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
- Production message-render callback, identity helper, avatar and channel card checks passed: own/received/queued identities, aliases, missing senders, account/photo guards, group dots removal, avatar profile opening, text/media long-press, failed-send handling, accessibility action, scalable bubble dimensions and channel menu dispatch.
- Group conversation and installed realtime SDK checks passed.
- Chat reliability (54 scenarios), bulk actions, private profile menu and header checks passed.
- Channel engagement, comments and inbox regressions passed.
- Physical phone acceptance pending: two group accounts, message sender identification, long-press actions on text/media, selection/reply/forward/delete, avatar profile opening, long names, large text, attachments, native touch handling and Android navigation modes. No replacement APK built in this change.

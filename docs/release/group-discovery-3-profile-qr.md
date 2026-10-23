# Group discovery milestone 3: Scan QR and My QR

Adds shared labelled Scan QR / My QR icon buttons directly below Find people in the HUB Create drawer and beside the search entry on the people-search screen. Buttons wrap on narrow layouts and retain 48-point minimum touch targets. Five bottom tabs and existing publishing options remain unchanged.

My QR opens a native, scrollable screen with the current account's avatar, name, username, QR and Share action. It uses the signed-in account UUID, not the mutable handle. Cached identity from a different account is suppressed immediately; profile changes update displayed identity through the existing profile context. Existing own-profile QR and profile-share links also now encode the stable profile ID. Older username QR links remain supported.

Reuses expo-camera, react-native-qrcode-svg, the existing profile-link resolver and independently authorized UserProfile screen. The existing scanner still supports group invitations with their confirmation flow. Scan callbacks are locked synchronously against duplicate frames, and checked against current account, focus, foreground, permission and mounted state. Camera permission can be requested or recovered via Settings; returning from Settings rereads permission. Invalid codes have a localized retry action. Profile links reject spoofed domains, credentials, unexpected paths, ports, query strings and fragments. Failed handle resolution has localized Retry; unresolved profiles show unavailable feedback. Signed-out destinations retain the existing pending-link sign-in handoff.

No backend changes, domain-association publication or deferred external-post-link work are included. Scanning decodes the profile URL inside Peefit and does not depend on website app-link association.

## Verification

- npm run release:check passed: TypeScript, both translation audits and 85 mobile preflight checks. New copy covers all 11 languages. Existing English-match warnings unchanged: de 152, es 8, fr 145, hi 133, it 151, ko 133, pl 138, ru 133, tr 134, zh 132.
- scripts/test-profile-qr.js passed against production components/services: shared action callbacks/touch targets, stable IDs across handle changes, account-safe identity/share, valid/invalid URL forms, duplicate scans, stale account callbacks, background/focus/unmount, denied permission/Settings, permission refresh, group compatibility, resolver failure/retry, stale account resolution, unavailable locator and pending sign-in destination.
- Existing people-search, profile-header, profile-engagement and group-invitations regressions passed.
- Phone acceptance remains pending: two physical accounts scan one another, actual camera permission denial/Settings return, invalid codes, profile privacy/deletion, account switching, larger text, small displays and Android navigation modes on a replacement signed APK. Mocked camera callbacks do not establish optical scan or native camera acceptance.
- No APK built. Milestone 4 requires separate build approval.

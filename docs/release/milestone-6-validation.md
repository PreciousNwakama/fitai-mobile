# Peefit Milestone 6 validation matrix

This is the release gate for real-account and production-device testing. Run the
cases on at least one small Android phone and one large Android phone/tablet,
with a second account available for privacy and realtime checks.

## Accounts and privacy

1. Create Account A and Account B through the real Supabase auth flow; verify
   email, sign out, and sign back in on both devices.
2. Set Account A profile, post, and story audiences to Everyone, Friends,
   Friends except, Specific friends, and Only me in separate checks.
3. Confirm Account B sees only content allowed by each audience. A follower who
   is not an accepted friend must not see Friends content.
4. Remove the friendship and confirm access disappears after refresh/realtime
   update. Confirm owners always retain access to their own content.
5. Confirm health fields (body report, blood pressure, progress, weight) never
   appear on another account's profile or public-profile response.

## Offline and recovery

1. Disable network after the app has loaded, then open Today, Fuel, Move,
   Profile, Calendar, Gym Finder, Body Report, Blood Pressure, Hub, and Chat.
2. Confirm cached/manual data remains readable, writes show a clear retry state,
   and no screen crashes or blocks navigation.
3. Restore network, retry each failed action, and confirm the remote state and
   notification inbox converge without duplicate posts/messages.

## Realtime and notifications

1. Keep Account A and B online. Send direct messages in both directions and
   confirm they appear without refresh; mark one read and verify the badge clears.
2. Start a live session as A, join as B, confirm viewer count and chat update in
   both directions, then leave and end the session.
3. Trigger a like, comment, follow, friend request, direct message, and live
   start. Confirm the inbox updates and the device push arrives when permission
   is granted.

## Release/device gate

- Verify keyboard avoidance, safe-area spacing, back navigation, touch targets,
  accessibility labels, and dark/light system bars on small and large Android
  devices.
- Verify camera, photo, calendar, location, microphone, health, and notification
  permission denial fallbacks.
- Verify account deletion removes the account and associated private data.
- Do not promote the production build until all cases pass with no blocker.

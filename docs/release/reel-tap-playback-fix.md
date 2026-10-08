# Full-screen reel tap playback

The Android 1.0.5 phone report showed video taps did not pause playback. The video now has a separate full-screen Pressable above the noninteractive native surface. Empty space in the controls overlay passes touches through; action buttons retain their own handlers. Pause intent updates synchronously, so a second tap resumes even before the native playing-change event arrives. Replay and source recovery reset that intent.

Validation: `npm run check` and `npm run test:reel-playback` pass, including tap-target and overlay hit-testing regression guards. Existing general translation warnings remain. These checks do not reproduce native Android touch dispatch on physical hardware.

Phone acceptance after replacement APK installation: tap the center and unused sides to pause; tap again to resume; repeat rapidly; pause then background/foreground and confirm it stays paused; resume and swipe to the next reel; verify like, comments, mute, navigation and replay still work separately. The delivered 1.0.5 APK disables Expo Updates, so this correction needs a replacement APK to reach that installation. No replacement build or OTA was initiated for this fix.

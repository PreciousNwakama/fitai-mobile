# Peefit Dependency Audit Notes

Last checked with:

```bash
npm.cmd audit --audit-level=moderate
```

## Current Result

`npm audit` reports 21 remaining transitive vulnerabilities:

- 17 moderate
- 4 high

The remaining advisories are currently pulled through Expo-related config/build packages, especially dependency paths involving:

- `@react-native-voice/voice`
- Expo config packages
- `expo-sharing`
- `expo-splash-screen`
- `react-native-health-connect`
- `react-native-localize`
- `@expo/ngrok`

## What Was Done

The safe command was run:

```bash
npm.cmd audit fix
```

This updated non-breaking lockfile entries where npm could do so.

## What Was Not Done

Do not run this before mobile testing without planning a full native retest:

```bash
npm.cmd audit fix --force
```

Npm reports that the force path would install breaking Expo package versions. That can regress native modules, voice input, sharing, splash screen, or build tooling.

## Recommended Resolution Path

For internal mobile testing, keep the current dependency set and test the native functionality.

Before public App Store / Google Play release:

1. Check whether Expo SDK and `@react-native-voice/voice` have compatible patched versions.
2. Upgrade one native dependency group at a time.
3. Rebuild iOS and Android development clients.
4. Re-run:

```bash
npm.cmd run check
npm.cmd run preflight:mobile
npx.cmd expo export --platform web --clear
npm.cmd audit --audit-level=moderate
```

5. Retest voice, sharing, splash screen, Health Connect, HealthKit, and notifications on real devices.

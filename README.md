# Peefit Mobile

Peefit is a React Native health and fitness companion built with Expo Dev Client and TypeScript.

## Stack

- React Native with Expo Dev Client
- TypeScript
- React Navigation
- Supabase for auth, profile, food logs, workouts, chat, and future persistence
- Free-first integrations where possible

## Local Setup

```powershell
npm.cmd install
```

Create `.env` from `.env.example` and fill in the Supabase public URL and anon key.

## Run

Browser preview:

```powershell
npx.cmd expo start --web --port 8082
```

Expo Go LAN preview:

```powershell
npm.cmd run start:go
```

Tunnel fallback:

```powershell
npm.cmd run start:tunnel
```

Custom development client:

```powershell
npm.cmd run start:dev-client
```

## Checks

```powershell
npm.cmd run check
npm.cmd run doctor
```

## Build Notes

EAS profiles are defined in `eas.json`:

- `development`: internal Expo Dev Client build
- `preview`: internal installable build
- `production`: store build

See `docs/STORE_READINESS.md`, `docs/QA_CHECKLIST.md`, and `docs/PRIVACY_AND_SAFETY.md` before preparing store submission.

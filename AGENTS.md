# FitAI Agent Instructions

## Project Direction

- Build FitAI as a React Native mobile app using Expo Dev Client.
- Do not implement the app as a web/Tailwind app.
- Use the Stitch export only as a visual and structural design reference.
- Translate Stitch screens into native React Native components.
- Keep the bottom navigation to exactly five tabs: Today, Fuel, Move, HUB, Me (internal routes: Today, Fuel, Move, Community, Profile).
- Keep Settings, Body Report, Calendar, Gym Finder, Language, Notifications, and related tools accessible from the Profile/More area.

- Keep Progress accessible from Me in Analytics and from Settings under Progress / Analytics. HUB is a primary bottom tab.

## Build Workflow

- Work milestone by milestone.
- Implement only the currently approved milestone.
- After each milestone, run checks, commit the changes, and push to GitHub.
- Stop after each pushed milestone and wait for user approval before starting the next milestone.
- Do not begin the next milestone without explicit permission.

## Version Control

- Use Git for all project changes.
- Push milestone commits to the GitHub repository.
- Use clear commit messages that describe the completed milestone.
- Do not commit secrets, API keys, local environment files, dependency folders, generated builds, logs, or temporary files.

## Design System

- Base the app styling on the Stitch "Luminous Vitality" direction.
- Prefer native React Native components and reusable shared primitives.
- Keep UI polished, accessible, readable, and practical on mobile screens.
- Avoid embedding exported Stitch HTML in the app.

## Planned Stack

- React Native with Expo Dev Client.
- TypeScript.
- React Navigation.
- Supabase for auth, database, storage, and realtime features when backend work begins.
- Secure backend/server functions for AI calls; do not expose AI API keys in the mobile app.

## Approval Gate

- If a milestone is complete, summarize the work and wait.
- If a scope question appears, ask before implementing beyond the approved milestone.

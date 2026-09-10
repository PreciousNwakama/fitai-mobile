# Move, exercise detail, and navigation consistency

Approved scope: verify Move's data, align exercise detail with the current native UI, and review responsive layouts and button destinations.

## Data findings

- Read-only verification on 2026-09-10 returned 1,324 exercises from the configured Supabase project using the public client key. Example `0001` is `3/4 sit-up`, with exercise-specific instructions and a CDN GIF URL.
- The registered Move screen is `src/screens/MoveScreen/index.tsx`, not the older `src/screens/MoveScreen.tsx`.
- Previously the registered screen displayed the catalog count while only loading/searching 24 records. The featured card sent the nonexistent `workout-of-day` ID. Filters compared equipment to display labels, and favorites had an empty handler.
- Move now pages the catalog, filters by its stored workout type, opens actual IDs, and persists favorites through the existing service. Search results and counts describe the loaded catalog. Offline fallback counts describe the smaller local library.
- Activity totals use daily summaries and workout logs. The fixed `12m` and `0 cal` exercise-card metadata was removed. Sets/reps/rest on detail are explicitly a suggested session, not imported measurements or a completed workout log.

## UI and navigation

- Exercise detail uses the current warm background, purple accents, Manrope/Be Vietnam Pro typography, readable title and instructions, and uncropped GIFs with a missing-media state.
- Flexible metadata/timer rows, growing buttons, 44-point icon targets, and scrolling actions accommodate narrow layouts and larger text. Move uses a virtualized one/two/three-column list based on width and text scale.
- AppScreen constrains content width on larger displays. Today's insight carousel responds to orientation changes.
- One shared native tab bar serves Today, Fuel, Move, Progress, Profile, and the screens that previously duplicated it. Community remains registered in the root stack and accessible from Profile. Saved navigation state was versioned for the changed tab structure.
- Legacy light palettes in messaging, channels, pricing, connections, and live workouts were aligned with the current screens.
- Pause prevents completing/skipping sets. Completed routine exercises offer Next/Finish. Skipping a catalog exercise no longer counts it as completed. Back preserves the caller; Next replaces the exercise detail route.
- Favorite failures display an error instead of pretending to save. Controls without available handlers are hidden. The sample connections list's hide action now dismisses a row locally; it does not claim to remove a real follower.

## Completed checks

- `node scripts/check-move-navigation.js`: passed. Covers 1,324-row paging, filters, empty results, selected IDs, difficulty preservation, instructions, media URL mapping, offline behavior, exactly five tabs, registered literal route destinations, and missing/empty button handlers across 137 imported files.
- `npm run check:fast`: TypeScript and translation audit passed. The translation audit reports existing English fallback warnings in ten languages.
- Android production JavaScript/Hermes export: passed, 4,350 modules. Generated output is outside the repository in the system temporary directory.
- `npm run check`: typecheck and translations passed; Expo dependency compatibility check reported pre-existing version mismatches in Expo SDK 57 packages and React Native. Package manifests and lockfile were not changed in this milestone.

## Device verification still required

No Android device/emulator was attached (`adb devices` returned an empty list). The checks above do not establish pixel-perfect rendering, successful authenticated writes under every account policy, or that every button has been physically tapped.

On an Expo Dev Client device, review narrow phone, landscape/tablet, and enlarged-text layouts. Tap all five tabs; open Community and the other Profile tools; search an exercise beyond the original first 24; filter Home/Gym/Studio; open the daily exercise; save/un-save a favorite and revisit it; start a suggested session; pause/resume; skip rest; complete sets; advance; and return to Move. Check media/network failure states and retry behavior.

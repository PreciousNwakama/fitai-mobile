# Move filters, favorites, and recorded sessions

The search toolbar previously reset filters instead of opening a filter UI. It now opens a native drawer with location (All/Home/Gym/Studio) and level (All/Beginner/Intermediate/Advanced); search, both filters, and the Favorites tab intersect, with an accurate result count and reset action.

Favorites use the existing account-owned user_favorites records. Selected hearts are red on white; the Favorites tab lists saved exercises and removes them when unliked. Exercise card media has a square white canvas with contained GIFs, avoiding tinted side bands without cropping the demonstration.

The catalog detail screen uses Move's warm palette, Manrope/Be Vietnam typography, rounded white cards, and purple controls. It contains one favorite heart and no star control. Session controls record foreground active time, pause during backgrounding, exclude rest/paused time, save completed sets in workout notes, and support saving partial sessions. Back navigation offers save/discard. Duplicate taps are locked; retries use the same workout-log ID, including when a summary refresh fails after the log was persisted.

Move's activity cards subscribe to account-scoped daily_summaries/workout_logs changes and refresh on foregrounding, focus, and a 15-second fallback interval while visible. Active minutes include precise seconds from new session notes; the Est. kcal label identifies estimates using the existing workout-intensity/weight and step formulas. Session activity updates after Save & finish. These figures are not continuous measurements of physical exercise by the phone camera.

Validation: TypeScript and translation audit, restored navigation checks, Move catalog/navigation checks, Fuel drawer/scanner checks, and check-move-experience.js passed. New tests cover every location/level combination, search and favorite intersections, removal, activity estimates, red-heart state, no star, pause/rest exclusion, failed-save retention, idempotent retries, repeated taps, and timer cleanup. Device visual, camera, and authenticated end-to-end checks were not available locally.

This update targets the installed Android preview runtime 1.0.2; no native dependency or APK change is required.

Published successfully to Android preview runtime 1.0.2 as update group `35719b92-6dcb-4051-93e1-0044de48c711`, from source commit `6105cfb`. Android bundle export passed.

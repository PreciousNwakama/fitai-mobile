# Fuel scanner and drawer controls — 2026-09-11

## Completed scope

- Scan food now mounts Expo Camera's barcode preview and requests camera permission on opening. Supported formats include EAN-13, EAN-8, UPC-A, UPC-E, and Code 128.
- Camera denial, permanent denial/settings, mount errors, manual barcode entry, missing products, retry, and network failures have explicit states/actions.
- Recognized and manually entered barcodes use the existing Open Food Facts service. The sample food/calorie insertion was removed from barcode lookup. Product name and nutrition populate Log a meal, with the 100 g basis displayed before saving.
- Corrected the service's per-100-g fields to use per-100-g nutrients consistently, rather than mixing serving values. Requests time out after 15 seconds; an unknown product's HTTP 404 is treated as no result.
- Duplicate camera detections are locked during lookup. Closing the scanner aborts the request, ignores late results, and releases the camera. Camera rendering pauses while the app is backgrounded.
- Fuel uses a single modal whose content changes between drawers. Its backdrop is a sibling of the interactive drawer, and the drawer no longer claims every touch. X, outside dismissal, and Android Back all use the close callback. The keyboard is dismissed on close; the header remains outside the scrolling content and the drawer can shrink when the keyboard opens.
- Shared resize/close buttons use the AI Coach's Lucide Maximize2/Minimize2 and X icons, with 44-point minimum touch targets and accessibility labels/state. Applied to Fuel, AI Coach, Calendar, Body Report, Gym Finder, community/profile previews and composers, Hub comments/stories/media, and the audience picker. Existing callbacks are preserved.

## Verification

- `node scripts/check-fuel-drawers.js`: passed. Executes the component code with mocked React hooks/native modules to test permission requests, camera mounting, duplicate suppression, no-result/retry, manual lookup, cancellation, denied permission/settings, resize/close/backdrop/back callbacks, single-modal transitions, and product-field mapping. Also checks nutrient basis, timeout, cancellation signal, and HTTP status handling.
- `node scripts/check-move-navigation.js`: passed. The handler audit now includes the shared drawer buttons; 139 imported files inspected.
- `npm run check:fast`: TypeScript and translation audit passed, with the existing ten language fallback warnings.
- Android/Hermes export: passed (4,352 modules); generated files remain in the system temporary directory outside Git.
- Read-only live lookup of sample barcode `3017620422003` through the updated service returned a product and numeric nutrition data. No meal was saved by this check.
- `git diff --check`: passed.

## Device review still needed

`adb devices` returned no attached device/emulator. The component checks do not simulate native touch dispatch, image recognition by actual camera hardware, or permission dialogs on a phone.

On Expo Dev Client, open Fuel → Scan food, grant camera permission, scan a physical EAN/UPC product, review the meal values, and close using X. Repeat with permission denied, a manual code, an unknown product, and a lookup in progress. Open Log a meal, focus an input, toggle expand/collapse, and close while the keyboard is open. Check the same resize/close icons in the other drawers listed above.

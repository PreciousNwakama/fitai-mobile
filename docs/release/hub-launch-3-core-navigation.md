# HUB launch milestone 3: Core navigation

One shared UI-only configuration in `src/config/hubRelease.ts` hides Live and Creators for version one. HUB and the legacy community screen expose Feed, Chats and Channels; Stories, Saved, categories and normal post controls remain. Hidden tab selections normalize to Feed. Feature panels, services, creator profiles, source implementations and backend records are retained.

Live and creator-directory refreshes are skipped before any data request. HUB create offers Post and Story. The existing Me creation sheet applies the same switch to its Live row and handler, avoiding a second route that could create a broadcast while the viewer is deferred; this is a visibility change, not a Me redesign.

Existing Live/creator feature links resolve to a localized deferred-feature screen; internal Live routes also render that screen instead of mounting the broadcaster/viewer. Back returns to the previous screen or HUB when opened without history. Normal member/profile, group and channel link handling remains. Ordinary creator-member profiles opened from existing posts remain usable. New feedback covers all 11 languages. Exactly five bottom tabs remain.

## Verification

- TypeScript and both translation audits passed; existing English-match warning counts unchanged.
- Release regressions execute the shared switches, rendered HUB creation callbacks, private creator/live loader functions and real linking-handler expression: no hidden requests, no Live create choice, stale-tab fallback and deferred links verified.
- Restored bottom-navigation callback checks passed. Its old `active="Hub"` assertion was corrected to the existing committed `active="HUB"` spelling; this mismatch predated this milestone.
- Channel links, Saved and story composer regressions passed. Mobile preflight passed 85 checks.

No migrations or backend permission changes. Phone layout, larger text, cold/warm links and account/sign-in navigation require the separately approved replacement APK. No build or milestone 4 work was started.

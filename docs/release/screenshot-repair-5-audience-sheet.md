# Screenshot repair 5: audience sheet resize controls

Removed the audience picker's expand/collapse button, import and state. The shared Who can see this? component used by post/story composers now has one size policy (maximum 85% of available height) and one scroll area for audience choices or searchable friend selection. Close, Back and the existing Done/Confirm action stay outside that scroll area. Safe-area top/bottom spacing and keyboard avoidance keep the sheet inside the usable screen. Back/Close have 44-point touch targets; choices and friends announce their checked states.

All five audience options, the existing friend-selection data source, draft selection, confirmation and saving callbacks remain in place. Other sheets' resize controls were not changed. The added Back accessibility label reuses existing translated copy; no new translation keys were added.

Passed TypeScript, translation audits (11 languages; ten unchanged general warning summaries), post publication/composer recovery regressions and mixed-media integration/composer regressions, including audience retention and publication payload. Source review confirms the resize references are removed and all scope/friend/apply handlers remain available.

Phone acceptance remains pending a separately approved replacement APK. Check every audience option; search/select friends in Friends except and Specific friends; confirm, reopen and inspect the saved selection; verify Close discards unsaved changes. Inspect smaller screens, keyboard-open scrolling and Android navigation-bar/iOS home-indicator spacing. No APK or OTA was built. Item 6 has not started; stop after commit/push for feedback.

# Milestone 4 — compact channel attachment editor

Replaced each attachment's Remove/Move earlier/Move later button stack with a single
48px three-dot control. Its menu offers Preview, Remove, Move earlier and Move later;
invalid boundary moves are disabled and guarded. Stable item IDs resolve actions
against the current selection, avoiding stale-index edits. Existing order/URIs/types
flow unchanged into draft persistence and publication queue acceptance.

Removed the permanently expanded composer preview and its toggle. Preview now opens
the selected photo/video in an explicit screen using the existing channel media
viewer, with Close and Android Back dismissal. Closing unmounts its media surface.
Menus support outside tap/Close/Back, dismiss the keyboard before opening, scroll for
larger text and pad above Android navigation controls using safe-area insets. The
attachment grid adapts between two/three columns, keeping thumbnails, video indicators
and order numbers visible. Busy/stale attachment actions cannot mutate the draft.
New attachment-options accessibility copy covers all 11 languages.

Passed TypeScript, both translation audits, production component interaction tests,
channel publication and shared publication queue regressions. Component tests cover
one trigger per attachment, first/last boundaries, mixed media and reorder/remove,
preview opening/unmount, Back dismissal, disabled controls and stale selections.
Existing translation warnings remain unchanged: de152, es8, fr145, hi133, it151,
ko133, pl138, ru133, tr134, zh132.

No backend changes or APK build. Physical phone acceptance is pending: exercise both
photo/video menus, preview playback, all dismissal routes, ordering through server
publication, small screens, larger text, keyboard and Android navigation modes.
Component/source tests do not establish native layout/playback acceptance.
Milestone 5 has not started.

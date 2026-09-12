# Move tracking and recommendations

Restores circular rest countdown and individual set completion circles, with progress and sets/reps/rest/level summaries. Exercise titles use a medium bold size. The filter drawer offers Beginner and Intermediate levels.

Featured recommendations use onboarding location, experience and goal preferences and rotate on refresh or returning to Move. Another eligible exercise is selected when available; a single match can repeat. No matches shows a preferences action instead of an unrelated recommendation. Goal matching uses catalog text categories.

Catalog selections reuse loaded exercise records, including the featured Start Now action. Uncached lookups have a timeout and retry rather than an indefinite spinner.

Validation: Move experience tests, Move navigation tests, restored navigation checks, TypeScript and translation audit passed. Translation audit reports existing English fallback warnings. Physical-device interaction was not tested in this environment.

Delivery: Android preview wireless update for runtime 1.0.2; no new APK required.

Published update group: `00b292c4-19b1-4fd6-bac0-fa99d09d3cd1`.
Android update: `01a09588-1836-798e-8648-f6c7a16acadb`.
Source commit: `ef56c8364e18128cf6b1c48c598adeeafdcde17a`.

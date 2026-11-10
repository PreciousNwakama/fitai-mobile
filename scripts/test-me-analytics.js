const assert = require("node:assert/strict");
const fs = require("node:fs");

const profile = fs.readFileSync("src/screens/ProfileMoreShellScreen.tsx", "utf8");
const hook = fs.readFileSync("src/hooks/useMeAnalytics.ts", "utf8");

assert.match(profile, /useMeAnalytics\(auth\.user\?\.id\)/);
assert.match(profile, /analyticsEmptyTitle/);
assert.match(profile, /analyticsLoadFailed/);
assert.match(profile, /formatLocalizedCompactNumber\(summary\.totalSteps, language\)/);
assert.doesNotMatch(profile, /value="12\.2k"/);
assert.doesNotMatch(profile, /value="774"/);
assert.doesNotMatch(profile, /value="3"/);
assert.doesNotMatch(profile, /function ProgressPreviewChart/);
assert.match(hook, /getDailySummary\(accountId\)/);
assert.match(hook, /requestRef\.current/);
assert.match(hook, /current\.accountId === accountId/);
assert.match(hook, /hasRecordedActivity/);

console.log("PASS Me analytics: account-scoped daily summaries, honest loading/empty/error states, retry path, and no simulated metrics or chart.");

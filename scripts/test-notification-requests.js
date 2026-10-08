const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync("src/utils/notificationRequests.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exportsObject });
const { NotificationRequests, NotificationNavigationGate } = exportsObject;
async function main() {
  const gate = new NotificationNavigationGate();
  let opens = 0;
  for (let visit = 0; visit < 10; visit++) {
    gate.reset();
    for (let tap = 0; tap < 3; tap++) gate.open(() => opens++);
  }
  assert.equal(opens, 10, "Every return permits one new visit, rapid taps cannot stack screens");
  gate.reset();
  assert.throws(() => gate.open(() => { throw Error("navigation unavailable"); }));
  gate.open(() => opens++);
  assert.equal(opens, 11);
  let resolve;
  let calls = 0;
  let successes = 0;
  const requests = new NotificationRequests(() => { calls++; return new Promise(r => { resolve = r; }); }, () => successes++, () => assert.fail());
  const first = requests.refresh();
  await requests.refresh();
  await requests.refresh();
  assert.equal(calls, 1);
  resolve([]);
  await new Promise(setImmediate);
  assert.equal(calls, 2, "Realtime bursts coalesce into one follow-up refresh");
  requests.stop();
  resolve([]);
  await first;
  assert.equal(successes, 1, "Closed screen ignores late completion");
  await requests.refresh();
  assert.equal(calls, 2);
  let rows = ["saved"], failed = 0;
  const recovery = new NotificationRequests(async () => { if (!failed) throw Error("offline"); return ["fresh"]; }, value => rows = value, () => failed++);
  await recovery.refresh();
  assert.deepEqual(rows, ["saved"], "Refresh failure retains visible notifications");
  await recovery.refresh();
  assert.deepEqual(rows, ["fresh"]);
  console.log("Notification regressions passed: repeated visits, rapid taps, navigation recovery, coalescing, disposal, retained rows, retry.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });

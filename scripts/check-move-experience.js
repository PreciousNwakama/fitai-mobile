const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
function load(file, modules = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { exports, ...globals, require: (name) => { assert.ok(name in modules, name); return modules[name]; } });
  return exports;
}
const { filterExercises } = load("src/screens/MoveScreen/filterExercises.ts");
const exercises = ["home", "gym", "studio"].flatMap((workoutType) => ["Beginner", "Intermediate", "Advanced"].map((level) => ({ id: `${workoutType}-${level}`, name: "Press", type: "Chest", equipment: "Weights", level, workoutType })));
for (const location of ["All", "Home", "Gym", "Studio"]) for (const level of ["All", "Beginner", "Intermediate", "Advanced"]) {
  const filtered = filterExercises(exercises, " chest ", location, level, [], false);
  assert.equal(filtered.length, (location === "All" ? 3 : 1) * (level === "All" ? 3 : 1));
}
assert.equal(filterExercises(exercises, "missing", "All", "All", [], false).length, 0);
assert.equal(filterExercises(exercises, "", "Gym", "Advanced", ["gym-Advanced", "home-Advanced"], true).length, 1);
assert.equal(filterExercises(exercises, "", "Gym", "Advanced", [], true).length, 0);
const { activityTotals } = load("src/screens/MoveScreen/activityTotals.ts");
const totals = activityTotals([{ durationMinutes: 1, intensity: "low", notes: JSON.stringify({ source: "move-session", activeSeconds: 90 }) }, { durationMinutes: 2, intensity: "medium", notes: "Older log" }], { totalSteps: 1000 }, 70);
assert.equal(totals.activeMinutes, 3.5);
assert.equal(totals.calories, Math.round(38.5 + (4.5 * 1.5 + 6.5 * 2) * 3.5 * 70 / 200));
assert.equal(activityTotals([], null).activeMinutes, 0);
console.log("PASS location/level combinations, search/favorites intersection, removal and activity totals including sub-minute sessions");

const jsx = (type, props) => ({ type, props });
const nodes = (node) => Array.isArray(node) ? node.flatMap(nodes) : node && typeof node === "object" ? [node, ...nodes(node.props?.children)] : [];
const text = (node) => Array.isArray(node) ? node.map(text).join(" ") : node && typeof node === "object" ? text(node.props?.children) : String(node ?? "");
const button = (tree, label) => nodes(tree).find((node) => node.type === "Pressable" && text(node).includes(label));
async function checkSession() {
  let cursor = 0, now = 0, left = 0, shouldFail = true;
  const slots = [], effects = [], timers = new Map(), logs = [], alerts = [];
  let timerId = 0;
  const react = {
    useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === "function" ? initial() : initial; return [slots[i], (value) => { slots[i] = typeof value === "function" ? value(slots[i]) : value; }]; },
    useRef(initial) { return react.useState(() => ({ current: initial }))[0]; },
    useEffect(effect, deps) { const i = cursor++, prev = slots[i]; if (!prev || deps.some((v, j) => v !== prev.deps[j])) effects.push(() => { prev?.cleanup?.(); slots[i] = { deps, cleanup: effect() }; }); }
  };
  const native = new Proxy({ StyleSheet: { create: (s) => s }, Alert: { alert: (...args) => alerts.push(args) }, AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } }, { get: (o, k) => o[k] ?? k });
  const component = load("src/screens/MoveScreen/components/SelectedExercise.tsx", {
    "./SessionTracker": { SessionTracker: "SessionTracker" },
    react, "react/jsx-runtime": { jsx, jsxs: jsx }, "react-native": native,
    "react-native-safe-area-context": { SafeAreaView: "SafeAreaView", useSafeAreaInsets: () => ({ bottom: 24 }) },
    "@react-navigation/native": { useNavigation: () => ({ dispatch() {} }), usePreventRemove() {} },
    "expo-image": { Image: "Image" }, "lucide-react-native": new Proxy({}, { get: (_, k) => k }),
    "react-i18next": { useTranslation: () => ({ i18n: { language: "en" } }) },
    "../../../data/auth": { useAuth: () => ({ user: { id: "user" } }) },
    "../../../services/ExerciseService": { exerciseService: { getExerciseMarks: async () => ({ favorited: false }), toggleFavorite: async () => ({ favorited: true }) } },
    "../../../services/WorkoutService": { logWorkout: async (user, log) => { logs.push(log); if (shouldFail) throw Error("Offline"); return { id: log.clientId }; } },
    "../styles": { colors: { primary: "#6B38D4" } }
  }, { Date: { now: () => now }, setInterval: (fn) => { timers.set(++timerId, fn); return timerId; }, clearInterval: (id) => timers.delete(id) });
  const props = { exercise: { id: "press", name: "Press", difficulty: "beginner", instructionSteps: { en: ["Press slowly."] }, instructions: {}, secondaryMuscles: [], workoutType: "home" }, onBack: () => left++ };
  const render = () => { cursor = 0; const tree = component.SelectedExercise(props); while (effects.length) effects.shift()(); return tree; };
  const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
  const tick = (seconds) => { now += seconds * 1000; for (const fn of [...timers.values()]) fn(); };
  let tree = render(); await flush(); tree = render();
  assert.ok(!nodes(tree).some((node) => node.type === "Star"));
  nodes(tree).find((node) => node.props?.accessibilityLabel === "Add to favorites").props.onPress(); await flush(); tree = render();
  assert.equal(nodes(tree).find((node) => node.type === "Heart").props.fill, "#EF4444");
  button(tree, "Start session").props.onPress(); tree = render(); tick(30); tree = render();
  button(tree, "Pause").props.onPress(); tree = render(); tick(30); tree = render();
  assert.equal(button(tree, "Paused").props.disabled, true);
  button(tree, "Resume").props.onPress(); tree = render();
  button(tree, "Complete set").props.onPress(); tree = render(); tick(20); tree = render();
  button(tree, "Skip rest").props.onPress(); tree = render(); tick(30); tree = render();
  button(tree, "Finish early").props.onPress(); button(tree, "Finish early").props.onPress(); await flush(); tree = render();
  assert.equal(logs.length, 1, "Repeated taps must not submit twice"); assert.equal(left, 0, "Failed saves keep the session open");
  assert.equal(logs[0].durationMinutes, 1, "Pause and rest must not count as active time");
  assert.equal(JSON.parse(logs[0].notes).setsCompleted, 1);
  shouldFail = false; button(tree, "Finish early").props.onPress(); await flush(); tree = render();
  assert.equal(logs[1].clientId, logs[0].clientId, "Retries retain their idempotency key"); assert.equal(left, 1);
  for (const slot of slots) slot?.cleanup?.(); assert.equal(timers.size, 0);
  console.log("PASS selected-exercise favorite color, no star, active timer, pause/rest exclusion, partial-save retry, duplicate-tap prevention and cleanup");
}
async function checkSaveRetry() {
  const rows = new Map(); let failSummary = true;
  const { logWorkout } = load("src/services/WorkoutService.ts", {
    "../data/exercises.json": { exercises: [] }, "../data/workouts.json": { routines: [] },
    "../lib/supabase": { supabase: { from(table) {
      assert.equal(table, "workout_logs");
      return { upsert(row) { rows.set(row.id, row); return { select: () => ({ single: async () => ({ data: row, error: null }) }) }; } };
    } } },
    "./CrashReportingService": { captureApiError() {} }, "./EventTrackingService": { trackAppEvent: async () => {} },
    "./DailySummaryService": { rebuildDailySummaryForDate: async () => { if (failSummary) throw Error("Summary unavailable"); } }
  });
  const input = { clientId: "existing-session", routineName: "Press", durationMinutes: 1.5, exercisesCompleted: 1, totalExercises: 1, intensity: "low", notes: "session notes" };
  await assert.rejects(logWorkout("owner", input), /Summary unavailable/);
  failSummary = false; const saved = await logWorkout("owner", input);
  assert.equal(rows.size, 1, "A retry after the log was saved must not create a second session");
  assert.equal(saved.userId, "owner"); assert.equal(saved.notes, "session notes");
  console.log("PASS persisted workout retry uses one session row when summary refresh fails after saving");
}
Promise.all([checkSession(), checkSaveRetry()]).catch((error) => { console.error(error); process.exitCode = 1; });

const { recommendationCandidates, nextRecommendation } = load("src/screens/MoveScreen/recommendExercise.ts");
const catalog = [
  { id: "h1", name: "Push-up", equipment: "body weight", workoutType: "home", difficulty: "beginner" },
  { id: "h2", name: "Squat", equipment: "body weight", workoutType: "home", difficulty: "beginner" },
  { id: "stretch", name: "Quad stretch", equipment: "body weight", workoutType: "home", difficulty: "beginner" },
  { id: "gym", name: "Bench press", equipment: "barbell", workoutType: "gym", difficulty: "intermediate" },
  { id: "cardio", name: "Jumping jacks", equipment: "body weight", workoutType: "home", difficulty: "beginner" }
];
const profile = { personalization: { preferredWorkoutType: "home", experienceLevel: "beginner", primaryGoal: "build_muscle" } };
const candidates = recommendationCandidates(catalog, profile);
assert.equal(candidates.length, 2);
assert.ok(candidates.every((item) => ["h1", "h2"].includes(item.id)));
let previous;
for (let i = 0; i < 10; i++) { const next = nextRecommendation(candidates, previous, () => 0); assert.notEqual(next.id, previous); previous = next.id; }
assert.equal(recommendationCandidates(catalog, { personalization: { ...profile.personalization, preferredWorkoutType: "studio" } }).length, 0);
assert.equal(recommendationCandidates(catalog, { personalization: { ...profile.personalization, primaryGoal: "improve_endurance" } })[0].id, "cardio");
assert.equal(recommendationCandidates(catalog, { personalization: { ...profile.personalization, preferredWorkoutType: "gym", experienceLevel: "intermediate" } })[0].id, "gym");
assert.equal(nextRecommendation([], "h1"), undefined);
assert.equal(nextRecommendation([catalog[0]], "h1").id, "h1");
const { SessionTracker } = load("src/screens/MoveScreen/components/SessionTracker.tsx", {
  "react-native": { StyleSheet: { create: (styles) => styles }, Text: "Text", View: "View" },
  "react-native-svg": { default: "Svg", Circle: "Circle" }, "lucide-react-native": { Check: "Check" },
  "../styles": { colors: { primary: "#6B38D4" } }, "react/jsx-runtime": { jsx, jsxs: jsx }
});
const tracker = SessionTracker({ completed: 1, sets: 3, rest: 42, paused: false, seconds: 30, reps: 12, level: "Beginner", started: true });
assert.equal(nodes(tracker).filter((node) => node.type === "Check").length, 1);
assert.ok(nodes(tracker).some((node) => node.props?.accessibilityLabel === "Set 1 completed"));
assert.ok(nodes(tracker).some((node) => node.props?.accessibilityLabel === "Set 2 in progress"));
assert.ok(text(tracker).includes("42"));
assert.match(text(tracker), /1\s*\/\s*3\s+sets completed/);
const finished = SessionTracker({ completed: 3, sets: 3, rest: 0, paused: false, seconds: 90, reps: 12, level: "Beginner", started: true });
assert.equal(nodes(finished).filter((node) => node.type === "Check").length, 3);
assert.ok(text(finished).includes("All sets complete"));
assert.ok(!fs.readFileSync("src/screens/MoveScreen/components/ExerciseFilters.tsx", "utf8").includes('"Advanced"'));
console.log("PASS preference matching, recommendation rotation, no-match/singleton cases, circular set completion/rest display and available filter levels");

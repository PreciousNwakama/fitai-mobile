// Regression checks without a device, account, or network mutation.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");

function loadService(db) {
  const source = fs.readFileSync("src/services/ExerciseService.ts", "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => {
    if (name.includes("supabase")) return { supabase: db };
    if (name.includes("WorkoutService")) return { exercises: [{ id: "local", name: "Local squat", muscle_group: ["quads"], equipment: "bodyweight", instructions: "Local instructions" }] };
    if (name.includes("difficultyClassifier")) return { classifyExerciseDifficulty: () => "beginner" };
    throw Error(`Unexpected dependency: ${name}`);
  } });
  return exports.exerciseService;
}

function fakeDatabase(rows, fail = false) {
  const ranges = [];
  return { ranges, from() {
    let filtered = rows;
    let range = [0, 499];
    return {
      select() { return this; }, order() { return this; },
      eq(key, value) { filtered = filtered.filter((row) => row[key] === value); return this; },
      range(start, end) { range = [start, end]; ranges.push(range); return this; },
      async returns() { return { data: fail ? null : filtered.slice(range[0], range[1] + 1), error: fail ? new Error("offline") : null }; },
      async maybeSingle() { return { data: filtered[0] ?? null, error: null }; }
    };
  } };
}

async function checkCatalog() {
  const rows = Array.from({ length: 1324 }, (_, index) => ({
    id: String(index), name: `Exercise ${index}`, workout_type: index % 2 ? "gym" : "home",
    difficulty: index % 2 ? "beginner" : "advanced", equipment: "body weight", media_id: "example",
    instruction_steps: { en: ["First step", "Second step"] }
  }));
  const db = fakeDatabase(rows);
  const service = loadService(db);
  const all = await service.getAllExercises(10000);
  assert.equal(all.length, 1324, "Catalog must extend beyond Supabase's 1,000-row cap");
  assert.equal(new Set(all.map((row) => row.id)).size, 1324);
  assert.equal(db.ranges.length, 3);
  assert.equal(all[0].difficulty, "advanced", "Home must not override the exercise's difficulty");
  const filtered = await service.getExercisesWithFilters({ workoutType: "gym", difficulty: "beginner", limit: 10000 });
  assert.equal(filtered.length, 662);
  assert.ok(filtered.every((row) => row.workoutType === "gym" && row.difficulty === "beginner"));
  const none = await service.getExercisesWithFilters({ workoutType: "studio" });
  assert.equal(none.length, 0, "Empty filters must not return fallback exercises");
  db.from = () => { throw new Error("Network must not be used for an already-loaded exercise"); };
  const detail = await service.getExerciseDetails("1323");
  assert.equal(detail, service.getLoadedExercise("1323"), "Hero and grid details must reuse the loaded catalog record");
  assert.equal(detail.id, "1323");
  assert.equal(detail.instructionSteps.en[1], "Second step");
  assert.match(detail.gifUrl, /example\.gif$/);
  assert.equal((await loadService(fakeDatabase(rows, true)).getAllExercises()).length, 1);
  assert.equal(await loadService(null).getExerciseCount(), 1, "Offline count must match available exercises");
  await assert.rejects(loadService(null).toggleFavorite("user", "local"), /offline/);
  console.log("PASS catalog paging, filtering, selected IDs, instructions, difficulty, media, and offline behavior");
}

function checkNavigation() {
  const entry = path.resolve("src/navigation/AppNavigator.tsx");
  const navigator = fs.readFileSync(entry, "utf8");
  const tabs = [...navigator.matchAll(/<MainTabs\.Screen\s+name="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, ["Today", "Fuel", "Move", "Community", "Profile"]);
  const registered = new Set([...navigator.matchAll(/<\w+\.Screen\s+name="([^"]+)"/g)].map((match) => match[1]));
  const seen = new Set();
  const failures = [];
  function inspect(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const source = fs.readFileSync(file, "utf8");
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function walk(node) {
      if (ts.isImportDeclaration(node) && node.moduleSpecifier.text.startsWith(".")) {
        const base = path.resolve(path.dirname(file), node.moduleSpecifier.text);
        const target = [".tsx", ".ts", "/index.tsx", "/index.ts"].map((ext) => base + ext).find(fs.existsSync);
        if (target) inspect(target);
      }
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /navigation/i.test(node.expression.expression.getText(ast)) && ["navigate", "replace", "push"].includes(node.expression.name.text)) {
        const destination = node.arguments[0];
        if (destination && ts.isStringLiteral(destination) && !registered.has(destination.text)) failures.push(`${file}: unregistered destination ${destination.text}`);
      }
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && /^(Pressable|TouchableOpacity|PressScale|Button|IconButton|GradientButton|DrawerCloseButton|DrawerResizeButton)$/.test(node.tagName.getText(ast))) {
        const attributes = node.attributes.properties;
        const handler = attributes.find((attribute) => attribute.name?.getText(ast) === "onPress");
        const disabled = attributes.some((attribute) => attribute.name?.getText(ast) === "disabled");
        const spread = attributes.some(ts.isJsxSpreadAttribute);
        const action = handler?.initializer && ts.isJsxExpression(handler.initializer) ? handler.initializer.expression : undefined;
        const emptyAction = action && ts.isArrowFunction(action) && ((ts.isIdentifier(action.body) && action.body.text === "undefined") || (ts.isBlock(action.body) && action.body.statements.length === 0));
        if ((!handler && !disabled && !spread) || emptyAction) failures.push(`${file}: missing button action`);
      }
      ts.forEachChild(node, walk);
    }
    walk(ast);
  }
  inspect(entry);
  assert.deepEqual(failures, []);
  console.log(`PASS five tabs, registered literal destinations, and button handlers across ${seen.size} imported files`);
  console.log("Static checks do not replace device interaction and visual tests.");
}

checkCatalog().then(checkNavigation).catch((error) => { console.error(error); process.exitCode = 1; });

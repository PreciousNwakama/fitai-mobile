// Component-level interaction checks with mocked native camera/permissions.
// These do not simulate the Android/iOS touch dispatcher or camera hardware.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

const jsx = (type, props) => ({ type, props });
function harness(file, extra = {}) {
  let cursor = 0;
  const slots = [], effects = [];
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (next) => { slots[index] = typeof next === "function" ? next(slots[index]) : next; }];
    },
    useRef(initial) { return react.useState(() => ({ current: initial }))[0]; },
    useEffect(effect, deps) {
      const index = cursor++, previous = slots[index];
      if (!previous || deps.some((value, i) => value !== previous.deps[i])) {
        effects.push(() => { previous?.cleanup?.(); slots[index] = { deps, cleanup: effect() }; });
      }
    }
  };
  const native = new Proxy({
    StyleSheet: { create: (value) => value, absoluteFill: {} },
    Keyboard: { dismiss() {} }, Platform: { OS: "android" },
    useWindowDimensions: () => ({ width: 360, height: 800 }),
    AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
    Linking: { openSettings: async () => {} },
    ...extra.native
  }, { get: (object, key) => object[key] ?? key });
  const modules = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": native,
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 24, bottom: 24 }) },
    "react-i18next": { useTranslation: () => ({ t: (_key, options) => options.defaultValue }) },
    "lucide-react-native": { Maximize2: "Maximize2", Minimize2: "Minimize2", X: "X" },
    "@expo/vector-icons": { MaterialIcons: "MaterialIcons" },
    "../styles": { styles: {}, colors: {} },
    "../../../components/DrawerControls": { DrawerControls: "DrawerControls" },
    ...extra.modules
  };
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, AbortController, require(name) { assert.ok(name in modules, name); return modules[name]; } });
  return {
    exports,
    render(name, props) { cursor = 0; const tree = exports[name](props); while (effects.length) effects.shift()(); return tree; },
    unmount() { for (const slot of slots) slot?.cleanup?.(); }
  };
}
function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  return [tree, ...nodes(tree.props?.children)];
}
function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join(" ");
  return typeof tree === "object" && tree ? text(tree.props?.children) : String(tree ?? "");
}
const find = (tree, type) => nodes(tree).find((node) => node.type === type);
const button = (tree, label) => nodes(tree).find((node) => node.type === "Pressable" && text(node).includes(label));
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

function checkDrawers() {
  let closed = 0, toggled = 0;
  const controls = harness("src/components/DrawerControls.tsx");
  let tree = controls.render("DrawerResizeButton", { expanded: false, onPress: () => toggled++ });
  assert.ok(find(tree, "Maximize2")); find(tree, "Pressable").props.onPress();
  tree = controls.render("DrawerResizeButton", { expanded: true, onPress: () => toggled++ });
  assert.ok(find(tree, "Minimize2")); find(tree, "Pressable").props.onPress();
  tree = controls.render("DrawerCloseButton", { onPress: () => closed++ });
  find(tree, "Pressable").props.onPress();
  assert.equal(toggled, 2); assert.equal(closed, 1);
  const sheet = harness("src/screens/FuelScreen/components/BottomSheet.tsx");
  const props = { visible: true, title: "Log a meal", collapsible: true, onClose: () => closed++, children: "Meal form" };
  tree = sheet.render("BottomSheet", props);
  const initialControls = find(tree, "DrawerControls").props;
  assert.equal(initialControls.expanded, false);
  initialControls.onToggle();
  tree = sheet.render("BottomSheet", props);
  assert.equal(find(tree, "DrawerControls").props.expanded, true);
  find(tree, "DrawerControls").props.onClose();
  find(tree, "Modal").props.onRequestClose();
  const backdrop = nodes(tree).find((node) => node.props?.accessibilityLabel === "Dismiss drawer");
  backdrop.props.onPress();
  assert.equal(closed, 4, "X, Android back, and backdrop must all close");
  assert.equal(nodes(backdrop.props.children).length, 0, "Backdrop must not wrap the interactive drawer");
  assert.ok(nodes(tree).every((node) => !node.props?.onStartShouldSetResponder));
  sheet.unmount();
  console.log("PASS drawer close/back/backdrop callbacks, resize state/icons, and independent backdrop");
}

async function checkScanner() {
  let permission = { granted: false, canAskAgain: true }, requested = 0, openedSettings = 0;
  const calls = [], found = [];
  let resolveLookup;
  const requestPermission = async () => { requested++; permission = { granted: true, canAskAgain: true }; return permission; };
  const getPermission = async () => permission;
  const scanner = harness("src/screens/FuelScreen/components/BarcodeScanner.tsx", {
    native: { Linking: { openSettings: async () => { openedSettings++; } } },
    modules: {
      "expo-camera": { CameraView: "CameraView", useCameraPermissions: () => [permission, requestPermission, getPermission] },
      "../../../services/FoodService": { searchOpenFoodFacts: (code, options) => { calls.push({ code, options }); return new Promise((resolve) => { resolveLookup = resolve; }); } }
    }
  });
  const props = { onFound: (food) => found.push(food), onManualEntry() {} };
  scanner.render("BarcodeScanner", props); await flush();
  assert.equal(requested, 1, "Opening Scan food should request camera permission");
  let tree = scanner.render("BarcodeScanner", props);
  const camera = find(tree, "CameraView"); assert.ok(camera, "Granted permission must mount the native camera");
  camera.props.onBarcodeScanned({ data: "1234567890123" });
  camera.props.onBarcodeScanned({ data: "1234567890123" });
  assert.equal(calls.length, 1, "Repeated detections must not create repeated lookups");
  resolveLookup(null); await flush(); tree = scanner.render("BarcodeScanner", props);
  assert.match(text(tree), /No product was found/); assert.equal(found.length, 0);
  button(tree, "Scan again").props.onPress(); tree = scanner.render("BarcodeScanner", props);
  find(tree, "CameraView").props.onBarcodeScanned({ data: "9876543210123" });
  const food = { name: "Actual product", caloriesPer100g: 123 };
  resolveLookup(food); await flush(); assert.equal(found[0], food);
  tree = scanner.render("BarcodeScanner", props);
  find(tree, "TextInput").props.onChangeText("12345678"); tree = scanner.render("BarcodeScanner", props);
  const pending = button(tree, "Look up food").props.onPress();
  assert.equal(calls[2].code, "12345678");
  scanner.unmount(); assert.equal(calls[2].options.signal.aborted, true);
  resolveLookup(food); await pending; await flush(); assert.equal(found.length, 1, "Late results after close must be ignored");
  permission = { granted: false, canAskAgain: false };
  const denied = harness("src/screens/FuelScreen/components/BarcodeScanner.tsx", {
    native: { Linking: { openSettings: async () => { openedSettings++; } } },
    modules: { "expo-camera": { CameraView: "CameraView", useCameraPermissions: () => [permission, requestPermission, getPermission] }, "../../../services/FoodService": {} }
  });
  tree = denied.render("BarcodeScanner", props); await flush();
  assert.equal(find(tree, "CameraView"), undefined);
  await button(tree, "Open settings").props.onPress(); await flush();
  assert.equal(openedSettings, 1); assert.equal(requested, 1); denied.unmount();
  console.log("PASS scanner permission, native preview, duplicate suppression, missing product/retry, manual lookup, cancellation, and denied permission");
}

async function checkNutrition() {
  const file = "src/services/FoodService.ts", source = fs.readFileSync(file, "utf8");
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const names = ["searchOpenFoodFacts", "getBarcodeCandidates", "readNutrient", "roundMacro", "toNumber", "parseServingWeight"];
  const functions = ast.statements.filter((node) => ts.isFunctionDeclaration(node) && names.includes(node.name?.text)).map((node) => node.getText(ast)).join("\n");
  const code = ts.transpileModule(functions, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const exports = {}; let options;
  vm.runInNewContext(code, { exports, i18n: { t: () => "Open Food Facts" }, axios: { get: async (_url, config) => {
    options = config; return { data: { status: 1, product: { product_name: "Test food", serving_size: "20 g", nutriments: { "energy-kcal_100g": 400, "energy-kcal_serving": 80, proteins_100g: 10, proteins_serving: 2 } } } };
  } } });
  const controller = new AbortController();
  const product = await exports.searchOpenFoodFacts("12345678", { signal: controller.signal });
  assert.equal(product.caloriesPer100g, 400); assert.equal(product.proteinPer100g, 10);
  assert.equal(options.signal, controller.signal); assert.equal(options.timeout, 12000);
  assert.equal(options.validateStatus(404), true); assert.equal(options.validateStatus(500), false);
  console.log("PASS nutrition basis, network timeout, and cancellation signal");
}

function checkFuelTransition() {
  const source = fs.readFileSync("src/screens/FuelScreen/index.tsx", "utf8");
  const ast = ts.createSourceFile("Fuel.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const component = ast.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === "FuelSheets");
  const code = ts.transpileModule(component.getText(ast) + "\nexport { FuelSheets };", { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(code, {
    exports, require: () => ({ jsx, jsxs: jsx, Fragment: "Fragment" }),
    BottomSheet: "BottomSheet", BarcodeScanner: "BarcodeScanner", MealSheet: "MealSheet", Text: "Text", View: "View", TextInput: "TextInput", Pressable: "Pressable", NutritionInput: "NutritionInput",
    meals: ["Breakfast", "Lunch", "Dinner", "Snacks"], styles: {}, colors: {}, roundOne: (value) => Math.round(value * 10) / 10
  });
  const draft = {};
  const props = { sheet: "barcode", setSheet: (value) => { props.sheet = value; } };
  for (const field of ["FoodName", "FoodCalories", "FoodProtein", "FoodCarbs", "FoodFat", "NutritionBasis", "CapturedImage", "ScannedFood"]) props[`set${field}`] = (value) => { draft[field] = value; };
  let tree = exports.FuelSheets(props);
  assert.equal(nodes(tree).filter((node) => node.type === "BottomSheet").length, 1);
  find(tree, "BarcodeScanner").props.onFound({ name: "Scanned product", caloriesPer100g: 120, proteinPer100g: 8, carbsPer100g: 4, fatPer100g: 0 });
  assert.equal(props.sheet, "meal"); assert.equal(draft.FoodName, "Scanned product"); assert.equal(draft.FoodCalories, "120"); assert.equal(draft.FoodFat, "0");
  assert.match(draft.NutritionBasis, /100 g/);
  tree = exports.FuelSheets(props);
  assert.equal(find(tree, "BarcodeScanner"), undefined, "Scanner must unmount when the meal drawer opens");
  assert.equal(nodes(tree).filter((node) => node.type === "BottomSheet").length, 1);
  find(tree, "BottomSheet").props.onClose();
  assert.equal(exports.FuelSheets(props), null);
  console.log("PASS single-modal scanner-to-meal transition, real nutrition fields, and close state");
}

(async () => { checkDrawers(); await checkScanner(); await checkNutrition(); checkFuelTransition(); })().catch((error) => { console.error(error); process.exitCode = 1; });

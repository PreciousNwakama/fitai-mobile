const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");

// Execute the actual restored tab callbacks with a mocked native renderer.
const routes = ["Today", "Fuel", "Move", "Community", "Profile"];
const labels = ["Today", "Fuel", "Move", "Hub", "Me"];
const jsx = (type, props) => ({ type, props });
function extract(file, name) {
  const source = fs.readFileSync(file, "utf8");
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let result;
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) result = node.getText(ast);
    if (ts.isVariableStatement(node) && node.declarationList.declarations.some((d) => d.name.getText(ast) === name)) result = node.getText(ast);
    ts.forEachChild(node, visit);
  }
  visit(ast);
  assert.ok(result, `${file}: ${name}`);
  return result;
}
function buttons(node) {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap(buttons);
  return [...(node.type === "Pressable" ? [node] : []), ...buttons(node.props?.children)];
}
for (const [file, component, tabs, active] of [
  ["src/screens/TodayScreen/index.tsx", "BottomNav", "tabs", 0],
  ["src/screens/FuelScreen/index.tsx", "BottomNav", "tabs", 1],
  ["src/screens/ProfileMoreShellScreen.tsx", "ProfileBottomNav", "profileTabs", 4]
]) {
  const calls = [];
  const navigation = { navigate: (...args) => calls.push(args) };
  const source = `${extract(file, tabs)}\n${extract(file, component)}\nexports.render = ${component};`;
  const code = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } }).outputText;
  const scope = { exports: {}, useNavigation: () => navigation, styles: {}, colors: {}, profileColors: {}, View: "View", Text: "Text", Pressable: "Pressable", MaterialIcons: "Icon", require: () => ({ jsx, jsxs: jsx }) };
  vm.runInNewContext(code, scope);
  const rendered = buttons(scope.exports.render({ bottomOffset: 40, bottom: 40, navigation }));
  assert.equal(rendered.length, 5);
  rendered.forEach((button, index) => {
    assert.equal(button.props.accessibilityState.selected, index === active);
    calls.length = 0;
    button.props.onPress();
    if (index === active) assert.equal(calls.length, 0);
    else {
      assert.equal(calls.length, 1);
      assert.equal(calls[0][0], "Main");
      assert.equal(calls[0][1].screen, routes[index], `${file}: ${labels[index]}`);
    }
  });
}
const hub = fs.readFileSync("src/screens/HubScreen/index.tsx", "utf8");
const move = fs.readFileSync("src/screens/MoveScreen/index.tsx", "utf8");
assert.match(hub, /<FloatingNav[^\n]+active="HUB"/);
assert.match(move, /navigation\.navigate\("Main", \{ screen: target \}\)/);
assert.match(fs.readFileSync("src/screens/ProfileMoreShellScreen.tsx", "utf8"), /onPress=\{\(\) => navigation\.navigate\("Progress"\)\}/);
assert.match(fs.readFileSync("src/screens/SecondaryFeatureScreens.tsx", "utf8"), /Progress \/ Analytics/);
console.log("PASS restored Today, Fuel and Me tab callbacks, selected states, HUB/Move wiring and Progress entry points");

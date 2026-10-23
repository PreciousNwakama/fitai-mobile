const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const profiles = JSON.parse(fs.readFileSync(path.join(root, "eas.json"), "utf8")).build;
const profile = profiles.standalone;
assert.equal(profile.extends, "preview");
assert.equal(profile.developmentClient, false);
assert.equal(profile.environment, "preview");
assert.equal(profiles.preview.android.buildType, "apk");
assert.equal(profiles.preview.env.EXPO_PUBLIC_BYPASS_AUTH, "false");
assert.equal(profile.env.PEEFIT_STANDALONE_BUILD, "true");

for (const standalone of [false, true]) {
  const result = spawnSync(process.execPath, [path.join(root, "node_modules/expo/bin/cli"), "config", "--type", "introspect", "--json"], {
    cwd: root,
    encoding: "utf8",
    timeout: 60000,
    env: { ...process.env, ...profiles.preview.env, PEEFIT_STANDALONE_BUILD: String(standalone) }
  });
  assert.equal(result.status, 0, "Expo native introspection failed");
  const config = JSON.parse(result.stdout);
  assert.equal(config.version, "1.0.10");
  assert.equal(config.runtimeVersion, "1.0.10");
  assert.equal(config.android.versionCode, 13);
  assert.equal(config.extra.bypassAuth, "false");
  const metadata = config._internal.modResults.android.manifest.manifest.application[0]["meta-data"];
  const enabled = metadata.find(row => row.$["android:name"] === "expo.modules.updates.ENABLED");
  assert.ok(enabled, "Native Expo Updates setting missing");
  assert.equal(enabled.$["android:value"], standalone ? "false" : "true");
  console.log(`PASS ${standalone ? "Standalone embedded-code startup" : "Existing profile update behavior"}: native updates ${enabled.$["android:value"]}, version 1.0.10, real authentication.`);
}
console.log("PASS Android standalone delivery profile and native configuration.");

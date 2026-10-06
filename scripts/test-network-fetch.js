const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
let calls = 0, responses = [];
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync("src/utils/networkFetch.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
  exports: exportsObject, AbortController, setTimeout, clearTimeout,
  fetch: async () => { calls++; const value = responses.shift(); if(value instanceof Error) throw value; return value; }
});
async function run() {
  calls=0; responses=[new Error("Network request failed"), {status:200}]; assert.equal((await exportsObject.networkFetch("https://example.test")).status,200); assert.equal(calls,2);
  calls=0; responses=[{status:503},{status:200}]; assert.equal((await exportsObject.networkFetch("https://example.test")).status,200); assert.equal(calls,2);
  calls=0; responses=[{status:403}]; assert.equal((await exportsObject.networkFetch("https://example.test")).status,403); assert.equal(calls,1);
  calls=0; responses=[new Error("Network request failed")]; await assert.rejects(exportsObject.networkFetch("https://example.test",{method:"POST"}),/Network/); assert.equal(calls,1);
  calls=0; responses=[{status:503}]; assert.equal((await exportsObject.networkFetch("https://example.test",{method:"DELETE"})).status,503); assert.equal(calls,1);
  const controller = new AbortController(); controller.abort(); calls=0; responses=[new Error("Aborted")]; await assert.rejects(exportsObject.networkFetch("https://example.test",{signal:controller.signal}),/Aborted/); assert.equal(calls,1);
  console.log("PASS 6 network recovery scenarios; writes are not repeated");
}
run().catch(error=>{console.error(error);process.exitCode=1;});

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
let clock = 0, nextTimer = 0;
const timers = new Map();
function setTimer(fn, delay) { const id = ++nextTimer; timers.set(id, { fn, at: clock + delay }); return id; }
function advance(ms) { clock += ms; for (const [id, timer] of [...timers]) if (timer.at <= clock) { timers.delete(id); timer.fn(); } }
function load(source, dependencies) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(source, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, setTimeout: setTimer, clearTimeout: id => timers.delete(id), require: name => dependencies[name] });
  return exports;
}
const { requestErrorMessage } = load("src/utils/requestError.ts", {});
let info, signed, response, calls;
const fileSystem = {
  FileSystemUploadType: { BINARY_CONTENT: 0 },
  getInfoAsync: async () => info,
  uploadAsync: async (...args) => { calls.push(args); return response; },
  createUploadTask:(url,uri,options,onProgress)=>({uploadAsync:async()=>{calls.push([url,uri,options]);onProgress({totalBytesSent:50,totalBytesExpectedToSend:100});onProgress({totalBytesSent:100,totalBytesExpectedToSend:100});return response;}})
};
const { uploadCommunityFile } = load("src/services/CommunityUploadService.ts", {
  "expo-file-system/legacy": fileSystem,
  "../lib/supabase": { supabase: { storage: { from: bucket => { assert.equal(bucket,"community-media"); return { createSignedUploadUrl: async path => { assert.equal(path,"owner/video.mp4"); return signed; } }; } } } },
  "../utils/requestError": { requestErrorMessage }
});
async function run() {
  const reset = () => { info={exists:true,size:1024}; signed={data:{signedUrl:"https://storage.example/upload?token=private"},error:null}; response={status:200,body:"{}"}; calls=[]; };
  reset(); await uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4");
  assert.equal(calls.length,1); assert.equal(calls[0][2].httpMethod,"PUT"); assert.equal(calls[0][2].headers["Content-Type"],"video/mp4");
  reset(); info.exists=false; await assert.rejects(uploadCommunityFile("file:///missing","owner/video.mp4","video/mp4"),/no longer available/); assert.equal(calls.length,0);
  for (const size of [0, -1, NaN, undefined]) {
    reset(); info.size=size; await assert.rejects(uploadCommunityFile("file:///empty","owner/video.mp4","video/mp4"), error => error.code === "MEDIA_PREPARATION_FAILED"); assert.equal(calls.length,0);
  }
  reset(); info.size=100*1024*1024+1; await assert.rejects(uploadCommunityFile("file:///large","owner/video.mp4","video/mp4"),/100 MB/); assert.equal(calls.length,0);
  reset(); signed={data:null,error:{message:"Permission denied"}}; await assert.rejects(uploadCommunityFile("file:///video","owner/video.mp4","video/mp4"),/Permission denied/); assert.equal(calls.length,0);
  reset(); response={status:413,body:'{"message":"Payload too large"}'}; await assert.rejects(uploadCommunityFile("file:///video","owner/video.mp4","video/mp4"),/too large/);
  reset(); response={status:500,body:'{"message":"Storage unavailable"}'}; await assert.rejects(uploadCommunityFile("file:///video","owner/video.mp4","video/mp4"),/Storage unavailable/);
  reset(); response={status:502,body:'<html>Bad gateway</html>'}; await assert.rejects(uploadCommunityFile("file:///video","owner/video.mp4","video/mp4"),/did not complete/);
  assert.match(requestErrorMessage({code:"PGRST205"},"network"),/feature is currently unavailable/);
  assert.match(requestErrorMessage({message:"JWT expired"},"network"),/sign in again/);
  reset();const bytes=[];await uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4",value=>bytes.push(value));assert.deepEqual(bytes,[.5,1]);assert.equal(calls[0][2].httpMethod,"PUT");
  reset();response=undefined;await assert.rejects(uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4",()=>{}),/cancelled/);
  reset();const early=new AbortController();early.abort();await assert.rejects(uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4",undefined,"community-media",early.signal),error=>error.code==="MEDIA_CANCELLED");assert.equal(calls.length,0);
  reset();let started,finish,cancelled=false;const late=new AbortController();fileSystem.createUploadTask=()=>({uploadAsync:()=>new Promise(resolve=>{started=true;finish=resolve;}),cancelAsync:async()=>{cancelled=true;finish(undefined);}});const upload=uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4",undefined,"community-media",late.signal);while(!started)await Promise.resolve();late.abort();await assert.rejects(upload);assert.equal(cancelled,true);
  assert.equal(timers.size,0);
  reset(); started=false; cancelled=false;
  fileSystem.createUploadTask=()=>({uploadAsync:()=>{started=true;return new Promise(()=>{});},cancelAsync:()=>{cancelled=true;return new Promise(()=>{});}});
  const stuck=uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4");
  while(!started)await Promise.resolve(); advance(90_000);
  await assert.rejects(stuck,error=>error.code==="MEDIA_UPLOAD_TIMEOUT");assert.equal(cancelled,true);assert.equal(timers.size,0);
  reset(); started=false; let progress;
  fileSystem.createUploadTask=(_url,_uri,_options,callback)=>{progress=callback;return {uploadAsync:()=>{started=true;return new Promise(()=>{});},cancelAsync:async()=>{}};};
  const moving=uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4");
  while(!started)await Promise.resolve();advance(80_000);progress({totalBytesSent:1,totalBytesExpectedToSend:100});advance(80_000);assert.equal(timers.size,2);
  // Repeated callbacks with unchanged bytes must not postpone stall recovery.
  progress({totalBytesSent:1,totalBytesExpectedToSend:100});advance(10_000);
  await assert.rejects(moving,error=>error.code==="MEDIA_UPLOAD_TIMEOUT");assert.equal(timers.size,0);
  reset();signed=new Promise(()=>{});
  const signing=uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4");
  await Promise.resolve();advance(30_000);
  await assert.rejects(signing,error=>error.code==="MEDIA_UPLOAD_TIMEOUT");assert.equal(calls.length,0);assert.equal(timers.size,0);
  reset();started=false;
  const longUpload=uploadCommunityFile("file:///video.mp4","owner/video.mp4","video/mp4");
  while(!started)await Promise.resolve();
  for(let i=1;i<=11;i++){advance(80_000);progress({totalBytesSent:i,totalBytesExpectedToSend:100});}
  advance(20_000);await assert.rejects(longUpload,error=>error.code==="MEDIA_UPLOAD_TIMEOUT");assert.equal(timers.size,0);
  console.log("PASS stalled upload recovers even when native cancel never settles; progressing transfers reset idle deadline and repeated bytes do not");
  console.log("PASS 17 media upload/error recovery scenarios including invalid/empty size, native upload-byte progress and cancellation");
}
run().catch(error => { console.error(error); process.exitCode=1; });

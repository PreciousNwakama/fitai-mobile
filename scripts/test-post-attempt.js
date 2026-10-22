const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript');
const disk=new Map(),copies=[];let fail=false;
function load(){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/services/PostAttemptService.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:name=>name.includes('async-storage')?{__esModule:true,default:{getItem:async k=>disk.get(k)??null,setItem:async(k,v)=>{if(fail)throw Error('disk full');disk.set(k,v);},removeItem:async k=>disk.delete(k)}}:{documentDirectory:'file:///documents/',deleteAsync:async()=>{},makeDirectoryAsync:async()=>{},copyAsync:async value=>copies.push(value)}});return exports;}
(async()=>{let api=load();const original=['file:///a.jpg','file:///b.png','file:///c.mp4'];
 const first=await api.retainPostAttempt('owner','caption/friends',original);assert.equal(copies.length,3);assert.match(first.id,/^[a-f0-9-]{36}$/);
 api=load();const retry=await api.retainPostAttempt('owner','caption/friends',original);assert.equal(retry.id,first.id);assert.equal(JSON.stringify(retry.uris),JSON.stringify(first.uris));assert.equal(copies.length,3);
 const other=await api.retainPostAttempt('second','caption/friends',original);assert.notEqual(other.id,first.id);
 await api.finishPostAttempt('owner','wrong');assert.equal((await api.retainPostAttempt('owner','caption/friends',original)).id,first.id);
 fail=true;await assert.rejects(api.retainPostAttempt('owner','edited caption',original));fail=false;assert.equal((await api.retainPostAttempt('owner','caption/friends',original)).id,first.id);
 await api.finishPostAttempt('owner',first.id);assert.notEqual((await api.retainPostAttempt('owner','caption/friends',original)).id,first.id);
 console.log('PASS durable post attempt: ordered two-photo/video staging, restart/same ID, account isolation, failed persistence retains previous attempt, confirmed completion permits a new post.');
})().catch(e=>{console.error(e);process.exitCode=1;});

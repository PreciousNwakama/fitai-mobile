const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const tick = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); };
const clone = value => JSON.parse(JSON.stringify(value));
const id = number => `00000000-0000-4000-8000-${String(number).padStart(12,"0")}`;
const user = id(1), thread = id(2);
const readTimers = new Map(); let timerId = 0;
function load(file, dependencies = {}) {
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(path.join(root,file),"utf8"), { compilerOptions: { module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, esModuleInterop:true } }).outputText;
  vm.runInNewContext(source, { module, exports:module.exports, require:name=>{if(!(name in dependencies))throw Error(`Unexpected import ${name}`);return dependencies[name];}, AbortController, Date, Intl, Math, Set, Map, Promise, JSON, setTimeout: (fn, delay) => { const id = ++timerId; readTimers.set(id, {fn, delay}); return id; }, clearTimeout: id => readTimers.delete(id) }, { filename:file });
  return module.exports;
}
const { ReliableConversation, ReliableInbox, compareMessages, compareTimestamps, concealRecalledMessage } = load("src/data/chatReliability.ts", {"../utils/chatSendError":load("src/utils/chatSendError.ts")});
const row = (n, time="2026-10-05T09:00:00.000000Z") => ({id:id(n),threadId:thread,senderId:user,receiverId:id(3),content:`message ${n}`,messageType:"text",createdAt:time});
const state = () => ({archived:false,muted:false,pinned:false,markedUnread:false});
function deferred() { let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject}; }
function fixture() {
  const disk = new Map();
  const f = { disk, rows:[row(10),row(11)].map(message=>({...message,senderId:id(3),receiverId:user})), state:state(), offline:false, failRead:false, failStorage:false, sends:0, releases:0, subscription:null };
  const deps = {
    storage:{getItem:async key=>disk.get(key)??null,setItem:async(key,value)=>{if(f.failStorage)throw Error("disk full");disk.set(key,value);}},
    page:async(_,__,before)=>{if(f.offline)throw Error("offline");const eligible=f.rows.filter(message=>!before||compareMessages(message,before)<0).sort(compareMessages);return {messages:eligible.slice(-2),hasMore:eligible.length>2};},
    state:async()=>{if(f.offline)throw Error("offline");return {...f.state};},
    read:async()=>{if(f.failRead)throw Error("read denied");},
    send:async pending=>{f.sends++;if(f.offline)throw Error("offline");let message=f.rows.find(message=>message.id===pending.clientMessageId);if(!message){message={...row(999),id:pending.clientMessageId,content:pending.content??"",createdAt:pending.createdAt};f.rows.push(message);}return message;},
    subscribe:(_,__,change,onState,connection)=>{f.subscription={change,onState,connection};return ()=>{f.subscription=null;};},
    release:async()=>{f.releases++;}
  };
  return {...f, deps, source:f, make:()=>new ReliableConversation(thread,user,deps)};
}
let passed = 0;
async function test(name, fn) { await fn();passed++;console.log(`PASS ${name}`); }

async function controllerTests() {
  await test("Forward preparation persists destination media before delivery and survives restart",async()=>{
    const f=fixture(),c=f.make();f.deps.prepare=async message=>({...message,content:"forward caption",localAttachments:[{type:"video",uri:"document://forward-full.mp4"}]});f.deps.send=async message=>{const saved=JSON.parse(f.disk.get(c.outboxKey)).pending[0];assert.equal(saved.localAttachments[0].uri,"document://forward-full.mp4");throw Error("offline");};await c.start();await c.enqueue({clientMessageId:id(81),threadId:thread,senderId:user,forwardSource:{threadId:id(90),messageId:id(91)}});await c.retryPending();assert.equal(c.getSnapshot().pending[0].content,"forward caption");c.stop();f.source.offline=true;const restored=f.make();await restored.start();assert.equal(restored.getSnapshot().pending[0].forwardSource.messageId,id(91));restored.stop();
  });
  await test("Cancel interrupts upload but cannot discard publication already committing",async()=>{
    const f=fixture(),c=f.make();let signal;f.deps.send=(_message,progress,abort)=>{signal=abort;progress({stage:"upload",progress:.2});return new Promise((_,reject)=>abort.addEventListener("abort",()=>reject(Object.assign(Error("Cancelled"),{code:"MEDIA_CANCELLED"}))));};await c.start();await c.enqueue({clientMessageId:id(80),threadId:thread,senderId:user,content:"unfinished"});await tick();assert.equal(await c.discard(id(80)),true);assert.equal(signal.aborted,true);await c.retryPending();assert.equal(c.getSnapshot().pending.length,0);const ack=deferred();f.deps.send=(_message,progress)=>{progress({stage:"insertion"});return ack.promise;};await c.enqueue({clientMessageId:id(79),threadId:thread,senderId:user,content:"committing"});await tick();assert.equal(await c.discard(id(79)),false);ack.resolve({...row(79),id:id(79)});await c.retryPending();assert.equal(c.getSnapshot().messages.at(-1).id,id(79));c.stop();
  });

  await test("Large history cache failure cannot block durable captioned video queue or stage progress",async()=>{
    const f=fixture(),c=f.make(),ack=deferred();f.deps.storage.setItem=async(key,value)=>{if(key===c.cacheKey)throw Error("Row too large");f.disk.set(key,value);};
    f.deps.send=async(message,progress)=>{progress({stage:"preparation",progress:.35});await ack.promise;return {...row(87),id:message.clientMessageId,content:message.content};};
    await c.start();await c.enqueue({clientMessageId:id(87),threadId:thread,senderId:user,content:"Complete clip and caption",localAttachments:[{type:"video",uri:"document://full.mp4"}]});await tick();
    assert.equal(c.getSnapshot().pending[0].transfer.stage,"preparation");const record=JSON.parse(f.disk.get(c.outboxKey));assert.equal(record.messages,undefined);assert.equal(record.pending[0].content,"Complete clip and caption");assert.equal(record.pending[0].localAttachments[0].uri,"document://full.mp4");
    ack.resolve();await c.retryPending();await tick();assert.equal(c.getSnapshot().pending.length,0);assert.equal(c.getSnapshot().messages.at(-1).id,id(87));c.stop();
  });
  await test("Legacy pending records migrate before the history cache is rewritten",async()=>{
    const f=fixture();f.source.offline=true;const c=f.make(),pending={clientMessageId:id(86),threadId:thread,senderId:user,content:"legacy caption",createdAt:new Date().toISOString(),status:"failed",localAttachments:[{type:"video",uri:"document://legacy-full.mp4"}]};f.disk.set(c.cacheKey,JSON.stringify({messages:[],pending:[pending]}));await c.start();await tick();assert.equal(JSON.parse(f.disk.get(c.outboxKey)).pending[0].clientMessageId,id(86));assert.equal(JSON.parse(f.disk.get(c.cacheKey)).pending,undefined);c.stop();const restored=f.make();await restored.start();assert.equal(restored.getSnapshot().pending[0].content,"legacy caption");assert.equal(restored.getSnapshot().pending[0].localAttachments[0].uri,"document://legacy-full.mp4");restored.stop();
  });
  await test("Unreadable legacy history is preserved while new outgoing messages use separate storage",async()=>{
    const f=fixture(),c=f.make();f.source.offline=true;const original=f.deps.storage.getItem;f.disk.set(c.cacheKey,"old outgoing content preserved");f.deps.storage.getItem=async key=>{if(key===c.cacheKey)throw Error("CursorWindow full");return original(key);};await c.start();await c.enqueue({clientMessageId:id(85),threadId:thread,senderId:user,content:"new message"});await tick();assert.equal(f.disk.get(c.cacheKey),"old outgoing content preserved");assert.equal(JSON.parse(f.disk.get(c.outboxKey)).legacyMigrated,false);assert.equal(JSON.parse(f.disk.get(c.outboxKey)).pending[0].clientMessageId,id(85));c.stop();
  });
  await test("Lost local storage acknowledgement does not reject an already durable queue",async()=>{
    const f=fixture(),c=f.make();f.source.offline=true;await c.start();f.deps.storage.setItem=async(key,value)=>{f.disk.set(key,value);if(key===c.outboxKey)throw Error("Lost acknowledgement");};await c.enqueue({clientMessageId:id(84),threadId:thread,senderId:user,content:"same ID"});await c.retryPending();assert.equal(c.getSnapshot().pending[0].clientMessageId,id(84));c.stop();
  });
  await test("Queue read failure blocks destructive overwrite and can recover without losing earlier sends",async()=>{
    const f=fixture(),c=f.make();f.source.offline=true;const original=f.deps.storage.getItem;let fail=true;const old={clientMessageId:id(83),threadId:thread,senderId:user,content:"preserved",createdAt:new Date().toISOString(),status:"failed"};f.disk.set(c.outboxKey,JSON.stringify({pending:[old]}));f.deps.storage.getItem=async key=>{if(fail&&key===c.outboxKey)throw Error("disk unavailable");return original(key);};await c.start();await assert.rejects(c.enqueue({clientMessageId:id(82),threadId:thread,senderId:user,content:"new"}),error=>error.code==="CHAT_STORAGE_FAILED");assert.equal(JSON.parse(f.disk.get(c.outboxKey)).pending.length,1);fail=false;await c.enqueue({clientMessageId:id(82),threadId:thread,senderId:user,content:"new"});await c.retryPending();assert.equal(c.getSnapshot().pending.length,2);c.stop();
  });

  await test("Location failure diagnostic and full coordinates survive offline restart without private error text",async()=>{
    const f=fixture();f.deps.send=async()=>{throw {code:'23514',message:'protected content token',stage:'insertion'};};const c=f.make();await c.start();const location={latitude:31.38493,longitude:121.04598};await c.enqueue({clientMessageId:id(88),threadId:thread,senderId:user,location});await tick();const failed=c.getSnapshot().pending[0];assert.equal(failed.diagnostic.code,'23514');assert.equal(failed.diagnostic.stage,'insertion');assert.equal(f.disk.get(c.cacheKey).includes('protected content token'),false);c.stop();f.source.offline=true;const restored=f.make();await restored.start();assert.deepEqual(clone(restored.getSnapshot().pending[0].location),location);assert.equal(restored.getSnapshot().pending[0].clientMessageId,id(88));restored.stop();
  });
  await test("Group authorization precedes cache hydration and never reveals revoked history",async()=>{
    const f=fixture();f.disk.set(`peefit:chat:v1:${user}:${thread}`,JSON.stringify({messages:[row(10)],pending:[],state:state()}));f.deps.authorize=async()=>{throw {code:"42501"};};const c=f.make(),seen=[];c.listen(()=>seen.push(c.getSnapshot()));await c.start();assert.ok(c.getSnapshot().accessRevoked);assert.ok(seen.every(snapshot=>snapshot.messages.length===0));assert.equal(f.disk.get(c.cacheKey),"");assert.equal(f.source.sends,0);
  });
  await test("Group joining boundary filters cached, paged and realtime history",async()=>{
    const f=fixture();f.deps.authorize=async()=>({visibleFrom:"2026-10-05T09:00:01Z"});f.source.rows=[row(10),row(11,"2026-10-05T09:01:00Z")];f.disk.set(`peefit:chat:v1:${user}:${thread}`,JSON.stringify({messages:[row(10)],pending:[],state:state()}));const c=f.make();await c.start();assert.deepEqual(clone(c.getSnapshot().messages).map(m=>m.id),[id(11)]);f.source.subscription.change({kind:"upsert",message:row(10)});assert.equal(c.getSnapshot().messages.length,1);c.stop();
  });
  await test("Revocation drains queued persistence, releases outbox and cannot resurrect on late send",async()=>{
    const f=fixture(),c=f.make();await c.start();const sent=deferred();f.deps.send=()=>sent.promise;await c.enqueue({clientMessageId:id(89),threadId:thread,senderId:user,content:"unsent"});await tick();await c.revokeAccess();sent.resolve({...row(89),id:id(89)});await tick();assert.equal(c.getSnapshot().messages.length,0);assert.equal(c.getSnapshot().pending.length,0);assert.equal(f.disk.get(c.cacheKey),"");assert.equal(f.source.releases,1);await assert.rejects(c.enqueue({clientMessageId:id(90),threadId:thread,senderId:user,content:"blocked"}));
  });
  await test("Repeated group revocations wait for the same pending disk write",async()=>{
    const f=fixture(),c=f.make();await c.start();await tick();const disk=deferred();f.deps.storage.setItem=async(key,value)=>{if(value)await disk.promise;f.disk.set(key,value);};const enqueue=c.enqueue({clientMessageId:id(88),threadId:thread,senderId:user,content:"pending disk"});await tick();const first=c.revokeAccess(),second=c.revokeAccess();assert.equal(first,second);disk.resolve();await Promise.all([enqueue,first,second]);assert.equal(f.disk.get(c.cacheKey),"");assert.equal(f.source.sends,0);
  });
  await test("Recall conceals all payload and quote fields for either sender",async()=>{
    for(const sender of [user,id(3)]){
      const original={...row(10),senderId:sender,text:"private text",textKey:"old",voiceUri:"voice",mediaUrl:"media",mediaType:"image",attachments:[{uri:"photo"}],location:{latitude:1,longitude:2},sharedPostId:"post",sharedPost:{content:"preview"},replyToId:id(11)};
      assert.equal(concealRecalledMessage(original),original);
      const hidden=concealRecalledMessage({...original,recalledAt:"2026-10-05T09:01:00Z"});
      assert.equal(hidden.content,"");assert.equal(hidden.text,"");
      for(const key of ["textKey","voiceUri","mediaUrl","mediaType","attachments","location","sharedPostId","sharedPost","replyToId"])assert.equal(hidden[key],undefined,key);
    }
  });
  await test("Receiver recall event clears cached payload and stale reload cannot restore it",async()=>{
    const f=fixture();const c=f.make();await c.start();
    const recalled={...f.source.rows[0],recalledAt:"2026-10-05T09:01:00Z",replyToId:id(11),mediaUrl:"old-media",sharedPostId:"old-post"};
    f.source.subscription.change({kind:"upsert",message:recalled});await tick();
    await c.sync();await tick();
    const hidden=c.getSnapshot().messages.find(message=>message.id===recalled.id);
    assert.ok(hidden.recalledAt);assert.equal(hidden.content,"");assert.equal(hidden.replyToId,undefined);assert.equal(hidden.mediaUrl,undefined);assert.equal(hidden.sharedPostId,undefined);
    const saved=JSON.parse(f.disk.get(c.cacheKey)).messages.find(message=>message.id===recalled.id);assert.equal(saved.content,"");assert.equal(saved.replyToId,undefined);c.stop();
    f.source.offline=true;const reopened=f.make();await reopened.start();const restored=reopened.getSnapshot().messages.find(message=>message.id===recalled.id);assert.ok(restored.recalledAt);assert.equal(restored.content,"");assert.equal(restored.replyToId,undefined);reopened.stop();
  });
  await test("Confirmed bulk hide/recall updates persisted cache and beats an older history response",async()=>{
    const f=fixture();const c=f.make();await c.start();const waiting=deferred();f.deps.page=()=>waiting.promise;const syncing=c.sync();await tick();c.applyConfirmedAction(id(10),"delete");c.applyConfirmedAction(id(11),"recall");waiting.resolve({messages:f.source.rows,hasMore:false});await syncing;await tick();const rows=c.getSnapshot().messages;assert.equal(rows.length,1);assert.equal(rows[0].id,id(11));assert.ok(rows[0].recalledAt);assert.equal(rows[0].content,"");const saved=JSON.parse(f.disk.get(c.cacheKey));assert.equal(saved.messages.length,1);assert.ok(saved.messages[0].recalledAt);c.stop();
  });
  await test("A queued album survives offline restart as one message with three ordered local files",async()=>{
    const f=fixture();f.source.offline=true;let c=f.make();await c.start();await c.enqueue({clientMessageId:id(73),threadId:thread,senderId:user,content:"one note",localAttachments:[0,1,2].map(n=>({type:"image",uri:`document://album-${n}`}))});await c.retryPending();await tick();c.stop();c=f.make();await c.start();assert.equal(c.getSnapshot().pending.length,1);assert.equal(c.getSnapshot().pending[0].content,"one note");assert.deepEqual(clone(c.getSnapshot().pending[0].localAttachments).map(item=>item.uri),["document://album-0","document://album-1","document://album-2"]);c.stop();
  });
  await test("History errors distinguish connection, session and permission failures and clear on recovery",async()=>{
    for(const [error,failure] of [[{code:"PGRST301"},"session"],[{code:"42501"},"unavailable"],[Error("offline"),"connection"],[{code:"42703"},"unknown"]]) {
      const f=fixture();const c=f.make();await c.start();const original=f.deps.page;f.deps.page=async()=>{throw error;};await c.sync();assert.equal(c.getSnapshot().failure,failure);assert.equal(c.getSnapshot().offline,failure==="connection");assert.equal(c.getSnapshot().messages.length,2);f.deps.page=original;await c.sync();assert.equal(c.getSnapshot().error,undefined);assert.equal(c.getSnapshot().failure,undefined);assert.equal(c.getSnapshot().offline,false);c.stop();
    }
  });
  await test("Enqueue waits for disk hydration and preserves a preexisting outgoing queue",async()=>{
    const f=fixture();f.source.offline=true;const gate=deferred();f.deps.storage.getItem=()=>gate.promise;const c=f.make();const starting=c.start();const sending=c.enqueue({clientMessageId:id(61),threadId:thread,senderId:user,content:"new"});gate.resolve(JSON.stringify({messages:[],pending:[{clientMessageId:id(60),threadId:thread,senderId:user,content:"saved",createdAt:"2026-10-05T08:00:00Z",status:"sending"}]}));await starting;await sending;await c.retryPending();assert.deepEqual(clone(c.getSnapshot().pending).map(r=>r.clientMessageId),[id(60),id(61)]);c.stop();
  });
  await test("History search reaches an older page and stops when the target was deleted",async()=>{
    const f=fixture();f.source.rows=Array.from({length:8},(_,n)=>row(n+10));f.deps.locate=async(_,__,target)=>f.source.rows.find(r=>r.id===target);const c=f.make();await c.start();assert.equal(await c.ensureVisible(id(10)),true);assert.equal(c.getSnapshot().messages.length,8);assert.equal(await c.ensureVisible(id(99)),false);c.stop();
  });
  await test("Older-page response cannot restore history cleared by a newer sync",async()=>{
    const f=fixture();f.source.rows=[row(8),row(9),row(10),row(11)];const c=f.make();await c.start();const gate=deferred();const original=f.deps.page;f.deps.page=(_,__,before)=>before?gate.promise:original(_,__,before);const older=c.loadOlder();f.source.state.clearedBefore="2026-10-05T09:00:00Z";f.source.rows=[];await c.sync();gate.resolve({messages:[row(8),row(9)],hasMore:false});await older;assert.equal(c.getSnapshot().messages.length,0);c.stop();
  });
  await test("Confirmed clear persists and stale sync cannot restore history",async()=>{
    const f=fixture();const c=f.make();await c.start();await tick();
    const gate=deferred();f.deps.page=()=>gate.promise;const loading=c.sync();await tick();
    await c.applyClearedHistory("2026-10-05T09:00:00Z");assert.equal(c.getSnapshot().messages.length,0);
    gate.resolve({messages:[row(10),row(11)],hasMore:false});await loading;
    assert.equal(c.getSnapshot().messages.length,0);
    f.deps.page=async()=>({messages:[row(15,"2026-10-05T09:01:00Z")],hasMore:false});await c.sync();assert.equal(c.getSnapshot().messages[0].id,id(15));
    await c.applyClearedHistory("2026-10-05T09:02:00Z");await tick();c.stop();
    f.source.offline=true;const next=f.make();await next.start();assert.equal(next.getSnapshot().messages.length,0);next.stop();
  });
  await test("Inbox clear watermark filters old cache during offline reopen",async()=>{
    const f=fixture();f.disk.set(`peefit:chat:v1:${user}:${thread}`,JSON.stringify({messages:[row(10)],pending:[],state:state()}));
    f.disk.set(`peefit:chat-clear:v1:${user}:${thread}`,"2026-10-05T09:00:00Z");f.source.offline=true;
    const c=f.make();await c.start();assert.equal(c.getSnapshot().messages.length,0);c.stop();
  });
  await test("Corrupt cache recovers from the server",async()=>{
    const f=fixture();f.disk.set(`peefit:chat:v1:${user}:${thread}`,"invalid JSON");const c=f.make();await c.start();assert.equal(c.getSnapshot().messages.length,2);c.stop();
  });
  await test("Timestamp comparison keeps PostgreSQL microseconds and UTC variants", async()=>{
    assert.ok(compareTimestamps("2026-10-05T09:00:00.000001Z","2026-10-05T09:00:00.000000+00:00")>0);
    assert.equal(compareTimestamps("2026-10-05T09:00:00.000Z","2026-10-05T09:00:00+00:00"),0);
  });
  await test("Older pages with identical timestamps do not skip or duplicate messages",async()=>{
    const f=fixture();f.source.rows=Array.from({length:7},(_,n)=>row(n+10));const c=f.make();await c.start();await c.loadOlder();await c.loadOlder();await c.loadOlder();assert.deepEqual(clone(c.getSnapshot().messages).map(r=>r.id),f.source.rows.map(r=>r.id));assert.equal(c.getSnapshot().hasMore,false);c.stop();
  });
  await test("Failed older page retains history and retries the same cursor",async()=>{
    const f=fixture();f.source.rows=[row(8),row(9),row(10),row(11)];const c=f.make();await c.start();f.source.offline=true;await c.loadOlder();assert.equal(c.getSnapshot().error,"older");assert.equal(c.getSnapshot().messages.length,2);f.source.offline=false;await c.loadOlder();assert.equal(c.getSnapshot().messages.length,4);c.stop();
  });
  await test("Cold offline reopen restores scoped cache and pending sends",async()=>{
    const f=fixture();const c=f.make();await c.start();await tick();c.stop();f.source.offline=true;const next=f.make();await next.start();assert.equal(next.getSnapshot().messages.length,2);assert.equal(next.getSnapshot().offline,true);const other=new ReliableConversation(thread,id(4),f.deps);await other.start();assert.equal(other.getSnapshot().messages.length,0);other.stop();next.stop();
  });
  await test("Reconnect reconciles edits, recalls, deleted rows, and mute/clear state",async()=>{
    const f=fixture();const c=f.make();await c.start();f.source.rows=[{...row(11),content:"recalled",recalledAt:"2026-10-05T09:01:00Z"},row(12)];f.source.state.muted=true;await c.sync();assert.equal(c.getSnapshot().messages.length,2);assert.equal(c.getSnapshot().messages[0].recalledAt,"2026-10-05T09:01:00Z");assert.equal(c.getSnapshot().state.muted,true);f.source.state.clearedBefore="2026-10-05T09:00:00.000000Z";f.source.rows=[row(13,"2026-10-05T09:00:00.000001Z")];await c.sync();assert.equal(c.getSnapshot().messages[0].id,id(13));c.stop();
  });
  await test("Realtime edit/delete received during a page load wins over its stale snapshot",async()=>{
    const f=fixture();const c=f.make();await c.start();const gate=deferred();f.deps.page=()=>gate.promise;const syncing=c.sync();await tick();f.source.subscription.change({kind:"upsert",message:{...row(11),content:"new edit"}});gate.resolve({messages:[row(10),row(11)],hasMore:false});await syncing;assert.equal(c.getSnapshot().messages.at(-1).content,"new edit");c.stop();
  });
  await test("A read-receipt failure does not discard loaded messages",async()=>{
    const f=fixture();f.source.failRead=true;const c=f.make();await c.start();await tick();assert.equal(c.getSnapshot().messages.length,2);assert.equal(c.getSnapshot().error,"read");assert.equal(c.getSnapshot().offline,false);c.stop();
  });
  await test("Empty and outgoing-only chats do not attempt read receipts",async()=>{
    const f=fixture();f.source.rows=[];let calls=0;f.deps.read=async()=>{calls++;};const c=f.make();await c.start();await tick();assert.equal(calls,0);
    f.source.rows=[row(14)];await c.sync();await tick();assert.equal(calls,0);
    f.source.state.markedUnread=true;await c.sync();await tick();assert.equal(calls,1);c.stop();
  });
  await test("Read synchronization coalesces overlapping requests",async()=>{
    const f=fixture(), gate=deferred();let calls=0,active=0,maximum=0;
    f.deps.read=async()=>{calls++;active++;maximum=Math.max(maximum,active);if(calls===1)await gate.promise;active--;};
    const c=f.make();await c.start();await tick();
    f.source.subscription.change({kind:"upsert",message:row(12)});
    f.source.subscription.change({kind:"upsert",message:row(13)});
    gate.resolve();await tick();assert.equal(maximum,1);assert.equal(calls,2);c.stop();
  });
  await test("Temporary read failures retry with a finite backoff and recover",async()=>{
    readTimers.clear();const f=fixture();let calls=0;
    f.deps.read=async()=>{calls++;if(calls<3)throw Error("Network request failed");};
    const c=f.make();await c.start();await tick();assert.equal(c.getSnapshot().error,undefined);
    let entry=[...readTimers.entries()][0];assert.equal(entry[1].delay,1000);readTimers.delete(entry[0]);entry[1].fn();await tick();
    entry=[...readTimers.entries()][0];assert.equal(entry[1].delay,5000);readTimers.delete(entry[0]);entry[1].fn();await tick();
    assert.equal(calls,3);assert.equal(readTimers.size,0);assert.equal(c.getSnapshot().offline,false);c.stop();
  });
  await test("Exhausted read retries remain actionable without blocking messages",async()=>{
    readTimers.clear();const f=fixture();let failing=true,calls=0;
    f.deps.read=async()=>{calls++;if(failing)throw Error("Network request failed");};
    const c=f.make();await c.start();await tick();
    for(const delay of [1000,5000,15000]){const entry=[...readTimers.entries()][0];assert.equal(entry[1].delay,delay);readTimers.delete(entry[0]);entry[1].fn();await tick();}
    assert.equal(calls,4);assert.equal(readTimers.size,0);assert.equal(c.getSnapshot().error,"read");assert.equal(c.getSnapshot().messages.length,2);
    failing=false;c.retryReadStatus();await tick();assert.equal(c.getSnapshot().error,undefined);c.stop();
  });
  await test("Closing cancels read retry and ignores late failures",async()=>{
    readTimers.clear();const f=fixture();f.deps.read=async()=>{throw Error("Network request failed");};const c=f.make();await c.start();await tick();assert.equal(readTimers.size,1);c.stop();assert.equal(readTimers.size,0);
    const next=fixture(),gate=deferred();next.deps.read=()=>gate.promise;const stopped=next.make();await stopped.start();await tick();stopped.stop();gate.reject(Error("denied"));await tick();assert.equal(stopped.getSnapshot().error,undefined);
  });
  await test("Persist before send; offline retry and restart use the same message id",async()=>{
    const f=fixture();f.source.offline=true;const c=f.make();await c.start();await c.enqueue({clientMessageId:id(50),threadId:thread,senderId:user,content:"saved text"});await c.retryPending();assert.equal(c.getSnapshot().pending[0].status,"failed");await tick();c.stop();f.source.offline=false;const next=f.make();await next.start();await next.retryPending();await tick();assert.equal(next.getSnapshot().pending.length,0);assert.equal(f.source.rows.filter(message=>message.id===id(50)).length,1);next.stop();
  });
  await test("A committed send with a lost response is acknowledged once on retry",async()=>{
    const f=fixture();const original=f.deps.send;let first=true;f.deps.send=async p=>{const delivered=await original(p);if(first){first=false;throw Error("lost acknowledgement");}return delivered;};const c=f.make();await c.start();await c.enqueue({clientMessageId:id(51),threadId:thread,senderId:user,content:"only once"});await c.retryPending();assert.equal(c.getSnapshot().pending.length,1);await c.retryPending();assert.equal(c.getSnapshot().pending.length,0);assert.equal(f.source.rows.filter(message=>message.id===id(51)).length,1);c.stop();
  });
  await test("Permission failures retain sends without reporting an offline connection or looping",async()=>{
    const f=fixture();let calls=0;f.deps.send=async()=>{calls++;throw {code:"42501",message:"denied"};};const c=f.make();await c.start();
    await c.enqueue({clientMessageId:id(52),threadId:thread,senderId:user,content:"blocked"});await c.retryPending();await tick();
    assert.equal(c.getSnapshot().offline,false);assert.equal(c.getSnapshot().pending[0].failure,"unavailable");
    await c.enqueue({clientMessageId:id(53),threadId:thread,senderId:user,content:"later"});await tick();const before=calls;await tick();assert.equal(calls,before);assert.ok(calls<=3);assert.equal(c.getSnapshot().pending.length,2);c.stop();
  });
  await test("Local inbox publication precedes send and a secondary index failure does not lose the queue",async()=>{
    const f=fixture();let published=false;const original=f.deps.send;f.deps.publish=async snapshot=>{if(snapshot.pending.length)published=true;};f.deps.send=async pending=>{assert.equal(published,true);return original(pending);};const c=f.make();await c.start();await c.enqueue({clientMessageId:id(54),threadId:thread,senderId:user,content:"indexed"});await c.retryPending();assert.equal(c.getSnapshot().pending.length,0);c.stop();
    const broken=fixture();broken.deps.publish=async()=>{throw Error("index full");};const next=broken.make();await next.start();await next.enqueue({clientMessageId:id(55),threadId:thread,senderId:user,content:"durable"});await next.retryPending();assert.equal(next.getSnapshot().pending.length,0);next.stop();
  });
  await test("Disk-full enqueue retains draft responsibility and does not send",async()=>{
    const f=fixture();const c=f.make();await c.start();f.source.failStorage=true;await assert.rejects(c.enqueue({clientMessageId:id(52),threadId:thread,senderId:user,content:"unsaved"}));assert.equal(f.source.sends,0);assert.equal(c.getSnapshot().pending.length,0);c.stop();
  });
  await test("Double retry is single-flight; new pending sends are not stranded",async()=>{
    const f=fixture();const gate=deferred();const original=f.deps.send;f.deps.send=async p=>{await gate.promise;return original(p);};const c=f.make();await c.start();await c.enqueue({clientMessageId:id(53),threadId:thread,senderId:user,content:"first"});await c.enqueue({clientMessageId:id(54),threadId:thread,senderId:user,content:"second"});const a=c.retryPending(),b=c.retryPending();assert.equal(a,b);gate.resolve();await a;await tick();assert.equal(c.getSnapshot().pending.length,0);assert.equal(f.source.sends,2);c.stop();
  });
  await test("Removing a failed send persists removal; disk failure rolls it back",async()=>{
    const f=fixture();f.source.offline=true;const c=f.make();await c.start();await c.enqueue({clientMessageId:id(55),threadId:thread,senderId:user,content:"remove"});await c.retryPending();f.source.failStorage=true;await c.discard(id(55));assert.equal(c.getSnapshot().pending.length,1);f.source.failStorage=false;await c.discard(id(55));assert.equal(c.getSnapshot().pending.length,0);await tick();c.stop();const next=f.make();await next.start();assert.equal(next.getSnapshot().pending.length,0);next.stop();
  });
  await test("Stopped conversations ignore late responses and reject cross-account sends",async()=>{
    const f=fixture();const gate=deferred();f.deps.page=()=>gate.promise;const c=f.make();const start=c.start();await tick();c.stop();gate.resolve({messages:[row(10)],hasMore:false});await start;assert.equal(c.getSnapshot().messages.length,0);await assert.rejects(c.enqueue({clientMessageId:id(56),threadId:thread,senderId:id(4),content:"wrong user"}));
  });
  await test("Inbox failed refresh preserves cache, and older requests cannot overwrite newer results",async()=>{
    const f=fixture();const one=deferred(),two=deferred();let calls=0;const c=new ReliableInbox(user,{storage:f.deps.storage,load:()=>++calls===1?one.promise:two.promise,subscribe:()=>()=>{}});const a=c.refresh(),b=c.refresh();two.resolve([{id:id(80),title:"new"}]);await b;one.resolve([{id:id(81),title:"old"}]);await a;assert.equal(c.getSnapshot().threads[0].title,"new");c.stop();const offline=new ReliableInbox(user,{storage:f.deps.storage,load:async()=>{throw Error("offline");},subscribe:()=>()=>{}});await offline.start();assert.equal(offline.getSnapshot().threads[0].title,"new");assert.equal(offline.getSnapshot().error,true);offline.stop();
  });
}

function database() {
  const db={messages:[],message_thread_user_state:[],message_threads:[{id:thread,user1_id:user,user2_id:id(3),thread_type:"private"}],insertCalls:0,upserts:0,offline:false,lostAck:false,metadataFailure:false,channels:[],rpcCalls:[]};
  class Query {
    constructor(table){this.table=table;this.filters=[];this.orders=[];this.mode="select";this.cap=Infinity;}
    select(){return this;}eq(k,v){this.filters.push(r=>r[k]===v);return this;}is(k,v){this.filters.push(r=>r[k]===v);return this;}gt(k,v){this.filters.push(r=>compareTimestamps(r[k],v)>0);return this;}
    or(value){const match=value.match(/^created_at\.lt\.(.+?),and\(created_at\.eq\.(.+?),id\.lt\.([\w-]+)\)$/);assert.ok(match,"Composite cursor must include both timestamp and id");this.filters.push(r=>compareTimestamps(r.created_at,match[1])<0||compareTimestamps(r.created_at,match[2])===0&&r.id<match[3]);return this;}
    order(key,{ascending}){this.orders.push({key,ascending});return this;}limit(cap){this.cap=cap;return this;}insert(value){this.mode="insert";this.value=value;return this;}update(value){this.mode="update";this.value=value;return this;}upsert(value){this.mode="upsert";this.value=value;return this;}
    async execute(single=false){
      if(db.offline)return {data:null,error:{code:"NETWORK",message:"offline"}};
      if(db.metadataFailure&&this.table==="message_threads"&&this.mode==="update")throw Error("metadata offline");
      let rows=db[this.table];
      if(this.mode==="insert"){db.insertCalls++;if(rows.some(r=>r.id===this.value.id))return {data:null,error:{code:"23505"}};const added={created_at:"2026-10-05T10:00:00.000000Z",deleted_at:null,read_at:null,...this.value};rows.push(added);if(db.lostAck){db.lostAck=false;return {data:null,error:{code:"NETWORK"}};}return {data:clone(added),error:null};}
      if(this.mode==="upsert"){db.upserts++;const existing=rows.find(r=>r.thread_id===this.value.thread_id&&r.user_id===this.value.user_id);if(existing)Object.assign(existing,this.value);else rows.push({...this.value});return {data:null,error:null};}
      rows=rows.filter(r=>this.filters.every(fn=>fn(r)));
      if(this.mode==="update")rows.forEach(r=>Object.assign(r,this.value));
      rows.sort((a,b)=>{for(const {key,ascending} of this.orders){const n=key==="created_at"?compareTimestamps(a[key],b[key]):String(a[key]).localeCompare(String(b[key]));if(n)return ascending?n:-n;}return 0;});rows=rows.slice(0,this.cap);
      return {data:clone(single?rows[0]??null:rows),error:null,count:rows.length};
    }
    maybeSingle(){return this.execute(true);}single(){return this.execute(true);}then(yes,no){return this.execute().then(yes,no);}
  }
  const client={rpc:async(name,args)=>{db.rpcCalls.push({name,args});return {data:name==="clear_chat_history" ? "2026-10-05T10:01:00.123456Z" : null,error:db.offline?Error("offline"):null};},from:table=>new Query(table),channel:name=>{const channel={name,handlers:[],on(_,filter,callback){this.handlers.push({filter,callback});return this;},subscribe(callback){this.connection=callback;db.channels.push(this);return this;}};return channel;},removeChannel:async()=>undefined};
  const service=load("src/services/MessagingService.ts",{"./StoryEngagementService":{storyRpc:async()=>{throw Error("Unexpected story send");}},"@react-native-async-storage/async-storage":{setItem:async(key,value)=>{db.clearMarker={key,value};}},"../utils/chatLocalization":{chatT:key=>key},"../lib/supabase":{supabase:client},"./LocationSharingService":{isSharedLocation:value=>Boolean(value?.latitude)},"../data/community":{loadCommunityPosts:async()=>[]}});
  return {db,service};
}
async function serviceTests() {
  await test("Production page query has stable timestamp/id cursors and applies clear/delete cutoffs",async()=>{
    const {db,service}=database();db.messages=Array.from({length:9},(_,n)=>({id:id(n+100),thread_id:thread,sender_id:user,content:String(n),created_at:"2026-10-05T09:00:00.000000Z",deleted_at:null}));
    let page=await service.loadDirectMessagePage(thread,user,undefined,3);const collected=[...page.messages];while(page.hasMore){page=await service.loadDirectMessagePage(thread,user,{id:page.messages[0].id,createdAt:page.messages[0].createdAt},3);collected.unshift(...page.messages);}assert.equal(new Set(collected.map(r=>r.id)).size,9);assert.equal(collected.length,9);
    db.message_thread_user_state=[{thread_id:thread,user_id:user,cleared_before:"2026-10-05T09:00:00.000000Z"}];assert.equal((await service.loadDirectMessagePage(thread,user)).messages.length,0);db.offline=true;await assert.rejects(service.loadDirectMessagePage(thread,user));
  });
  await test("Production send preserves its id and full payload after lost acknowledgement and metadata failure",async()=>{
    const {db,service}=database();const input={clientMessageId:id(200),threadId:thread,senderId:user,receiverId:id(3),content:"reply",replyToId:id(100),sharedPostId:id(101)};db.lostAck=true;const sent=await service.sendDirectMessage(input);assert.equal(sent.id,input.clientMessageId);await service.sendDirectMessage(input);assert.equal(db.insertCalls,1);assert.equal(db.messages[0].reply_to_id,id(100));assert.equal(db.messages[0].shared_post_id,id(101));db.metadataFailure=true;const next=await service.sendDirectMessage({...input,clientMessageId:id(201)});assert.equal(next.id,id(201));
  });
  await test("Send resolves the stored private recipient and group target",async()=>{
    const {db,service}=database();await service.sendDirectMessage({clientMessageId:id(202),threadId:thread,senderId:user,receiverId:id(99),content:"canonical"});assert.equal(db.messages[0].receiver_id,id(3));
    db.message_threads[0].thread_type="group";await service.sendDirectMessage({clientMessageId:id(203),threadId:thread,senderId:user,receiverId:id(3),content:"group"});assert.equal(db.messages[1].receiver_id,null);
  });
  await test("Clearing uses only server cutoff and propagates failure",async()=>{
    const {db,service}=database();const cutoff=await service.clearThreadForUser(thread,user);
    assert.equal(cutoff,"2026-10-05T10:01:00.123456Z");assert.equal(db.upserts,0);
    assert.equal(db.rpcCalls[0].name,"clear_chat_history");assert.equal(db.rpcCalls[0].args.target,thread);
    assert.equal(db.clearMarker.value,cutoff);assert.equal(db.clearMarker.key,`peefit:chat-clear:v1:${user}:${thread}`);
    db.offline=true;await assert.rejects(service.clearThreadForUser(thread,user));
    await assert.rejects(service.clearThreadForUser("invalid",user));
  });
  await test("Production read receipts call the scoped RPC and propagate failures",async()=>{
    const {db,service}=database();db.messages=[{id:id(300),thread_id:thread,sender_id:id(3),receiver_id:user,created_at:"2026-10-05T09:00:00Z",read_at:null}];await service.markDirectMessagesRead(thread,user);await service.markDirectMessagesRead(thread,user);assert.equal(db.upserts,0);assert.equal(db.rpcCalls.length,2);assert.equal(db.rpcCalls[0].name,"mark_chat_read");assert.equal(db.rpcCalls[0].args.target,thread);db.offline=true;await assert.rejects(service.markDirectMessagesRead(thread,user));
  });
  await test("Production realtime emits edit, soft-delete, hard-delete, scoped state and reconnect events",async()=>{
    const {db,service}=database();const changes=[],states=[],connections=[];service.subscribeToConversation(thread,user,c=>changes.push(c),()=>states.push(true),c=>connections.push(c));const channel=db.channels[0];assert.equal(channel.handlers[0].filter.event,"*");const event=channel.handlers[0].callback;
    event({eventType:"UPDATE",new:{id:id(400),thread_id:thread,sender_id:user,content:"edited",created_at:"2026-10-05T09:00:00Z"},old:{}});event({eventType:"UPDATE",new:{id:id(400),deleted_at:"now"},old:{}});event({eventType:"DELETE",old:{id:id(401)},new:{}});assert.deepEqual(changes.map(c=>c.kind),["upsert","delete","delete"]);
    channel.handlers[1].callback({new:{thread_id:id(99)},old:{}});channel.handlers[1].callback({new:{thread_id:thread},old:{}});assert.equal(states.length,1);channel.connection("CHANNEL_ERROR");channel.connection("SUBSCRIBED");assert.deepEqual(connections,[false,true]);
  });
}
async function mediaTests(){
  const files=new Map([["cache://photo","photo"]]);let uploads=0,findResult,failSend=true,sends=0,failAlbumUpload=false;const objects=new Set();
  const service=load("src/services/ChatMediaService.ts",{
    "expo-file-system/legacy":{documentDirectory:"document://",EncodingType:{Base64:"base64"},getInfoAsync:async uri=>({exists:files.has(uri),size:files.has(uri)?100:0}),moveAsync:async({from,to})=>{assert.ok(files.has(from));files.set(to,files.get(from));files.delete(from);},makeDirectoryAsync:async()=>{},copyAsync:async({from,to})=>{assert.ok(files.has(from));files.set(to,files.get(from));},readAsStringAsync:async uri=>{if(!files.has(uri))throw Error("missing file");return files.get(uri);},deleteAsync:async uri=>files.delete(uri)},
    "./VideoPreparationService":{preparePostVideo:async(uri,options)=>{assert.equal(options.maxBytes,16*1024*1024);const output=`${uri}.native.mp4`;files.set(output,"prepared full video");return {uri:output,temporary:true};}},
    "./CommunityUploadService":{uploadCommunityFile:async(uri,path)=>{uploads++;if(failAlbumUpload && path.endsWith("_1.jpg")){failAlbumUpload=false;throw Error("offline during album upload");}if(objects.has(path))throw Object.assign(Error("Duplicate"),{status:409});assert.ok(files.has(uri));objects.add(path);}},"../lib/supabase":{supabase:{storage:{from:()=>({upload:async path=>{uploads++;if(failAlbumUpload && path.endsWith("_1.jpg")){failAlbumUpload=false;throw Error("offline during album upload");}if(objects.has(path))return {error:{statusCode:"409"}};objects.add(path);return {error:null};},createSignedUrl:async path=>({data:{signedUrl:`signed://${path}`},error:null})})}}},
    "./MessagingService":{isUuid:value=>/^[0-9a-f-]{36}$/.test(value),findSentMessage:async()=>findResult,sendDirectMessage:async message=>{sends++;if(failSend)throw Error("offline after upload");return {...row(70),id:message.clientMessageId,mediaUrl:message.mediaUrl,attachments:message.attachments,content:message.content};}}
  });
  const pending={clientMessageId:id(70),threadId:thread,senderId:user,createdAt:"2026-10-05T09:00:00Z",status:"pending",mediaLocalUri:"cache://photo",mediaType:"image"};
  await test("Attachment survives picker-cache eviction and retries the same uploaded object",async()=>{
    const staged=await service.stageChatMedia(pending);files.delete("cache://photo");await assert.rejects(service.deliverChatMessage(staged));failSend=false;const sent=await service.deliverChatMessage(staged);assert.equal(sent.id,id(70));assert.equal(objects.size,1);assert.equal(uploads,2);assert.equal(sends,2);await service.releaseChatMedia(staged);assert.equal(files.has(staged.mediaLocalUri),false);
  });
  await test("Video preparation uses the deployed limit, retains original and reuses durable output on retry",async()=>{
    files.set("cache://clip","original full clip");const staged=await service.stageChatMedia({...pending,clientMessageId:id(72),mediaLocalUri:"cache://clip",mediaType:"video"});failSend=true;await assert.rejects(service.deliverChatMessage(staged));assert.ok(files.has(staged.mediaLocalUri));assert.ok(files.has(`${staged.mediaLocalUri}.prepared.mp4`));failSend=false;const stages=[];const sent=await service.deliverChatMessage(staged,value=>stages.push(value.stage));assert.ok(stages.includes("preparation"));assert.ok(stages.includes("upload"));assert.equal(stages.at(-1),"insertion");assert.equal(sent.id,id(72));assert.equal([...objects].filter(path=>path.includes(id(72))).length,1);await service.releaseChatMedia(staged);assert.equal(files.has(`${staged.mediaLocalUri}.prepared.mp4`),false);
  });
  await test("Acknowledged attachment does not require an evicted file; cleanup stays in private storage",async()=>{
    findResult={...row(70),id:id(70)};assert.equal((await service.deliverChatMessage(pending)).id,id(70));files.set("other://photo","protected");await service.releaseChatMedia({...pending,mediaLocalUri:"other://photo"});assert.equal(files.has("other://photo"),true);
  });
  await test("Album stages three files, preserves order/caption and retries atomically after upload failure",async()=>{
    findResult=undefined;failSend=false;failAlbumUpload=true;
    const localAttachments=Array.from({length:3},(_,index)=>{const uri=`cache://album-${index}`;files.set(uri,`photo-${index}`);return {type:"image",uri};});
    const album=await service.stageChatMedia({...pending,clientMessageId:id(71),mediaLocalUri:undefined,localAttachments,content:"one caption"});
    localAttachments.forEach(item=>files.delete(item.uri));
    const beforeSends=sends;await assert.rejects(service.deliverChatMessage(album));assert.equal(sends,beforeSends,'A partial upload never publishes an album');
    failSend=false;const sent=await service.deliverChatMessage(album);
    assert.equal(sent.id,id(71));assert.equal(sent.content,"one caption");assert.equal(sent.attachments.length,3);
    sent.attachments.forEach((item,index)=>assert.ok(item.storagePath.endsWith(`_${index}.jpg`)));
    assert.equal([...objects].filter(path=>path.includes(id(71))).length,3,'Retry reuses the same three objects');
    findResult=sent;await service.releaseChatMedia(album);assert.equal((await service.deliverChatMessage(album)).id,id(71),'Lost acknowledgement succeeds even after local cleanup');
    assert.ok(album.localAttachments.every(item=>!files.has(item.uri)));
  });
}
(async()=>{await controllerTests();await serviceTests();await mediaTests();console.log(`\nPASS Chat reliability: ${passed} behavior scenarios using the production controller and service code; no live data mutated.`);})().catch(error=>{console.error(error);process.exitCode=1;});

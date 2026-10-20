const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(file,deps={},extra={}){const exported={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{exports:exported,require:name=>{if(!(name in deps))throw Error(name);return deps[name];},AbortController,Date,Map,Set,Promise,JSON,...extra});return exported;}
const memory=new Map();const storage={getItem:async key=>memory.get(key)??null,setItem:async(key,value)=>memory.set(key,value)};
const {LocalChatInbox}=load('src/data/localChatInbox.ts',{'@react-native-async-storage/async-storage':storage,'./chatReliability':load('src/data/chatReliability.ts',{'../utils/chatSendError':load('src/utils/chatSendError.ts')})});
const thread={id:'thread',otherUserId:'peer',threadType:'private',title:'Peer',lastMessageAt:'2026-10-08T01:00:00Z',unread:0,archived:false,muted:false,pinned:false,markedUnread:false};
const pending={clientMessageId:'message',threadId:'thread',senderId:'owner',receiverId:'peer',content:'Hello',createdAt:'2026-10-08T01:01:00Z',status:'failed'};
async function run(){
 const index=new LocalChatInbox(storage);let signals=0;const unlisten=index.listen('owner',()=>signals++);
 await index.update('owner',thread,{draft:'Unsent draft',draftAt:'2026-10-08T01:02:00Z'});
 let rows=await index.merge('owner',[]);assert.equal(rows.length,1);assert.equal(rows[0].localStatus,'draft');assert.equal(rows[0].lastMessage,'Unsent draft');
 await index.update('owner',thread,{pending:[pending]});assert.equal((await index.merge('owner',[]))[0].localStatus,'draft');
 await index.update('owner',thread,{draft:'',pending:[pending]});rows=await index.merge('owner',[]);assert.equal(rows[0].localStatus,'failed');assert.equal(rows[0].lastMessage,'Hello');
 for(const status of ['pending','sending']){await index.update('owner',thread,{pending:[{...pending,status}]});assert.equal((await index.merge('owner',[]))[0].localStatus,status);}
 assert.equal((await index.merge('other',[])).length,0);
 const restarted=new LocalChatInbox(storage);assert.equal((await restarted.merge('owner',[]))[0].localStatus,'sending');
 const saved={...thread,lastMessage:'Hello',lastMessageAt:pending.createdAt};await restarted.update('owner',saved,{pending:[]});assert.equal((await restarted.merge('owner',[]))[0].lastMessage,'Hello');
 rows=await restarted.merge('owner',[{...saved,unread:3,archived:true}]);assert.equal(rows.length,1);assert.equal(rows[0].unread,3);assert.equal(rows[0].archived,true);assert.equal(rows[0].localStatus,undefined);
 await restarted.update('owner',{...saved,clearedBefore:'2026-10-08T01:03:00Z',lastMessage:undefined},{pending:[]});assert.equal((await restarted.merge('owner',[])).length,0);
 await restarted.update('owner',thread,{draft:'New draft',draftAt:'2026-10-08T01:04:00Z'});await restarted.forget('owner',thread.id);assert.equal((await restarted.merge('owner',[])).length,0);
 await Promise.all([index.update('owner',thread,{draft:'one',draftAt:'2026-10-08T01:04:00Z'}),index.update('owner',thread,{draft:'two',draftAt:'2026-10-08T01:05:00Z'})]);assert.equal((await index.merge('owner',[]))[0].lastMessage,'two');assert.ok(signals>0);unlisten();
 const legacyId='00000000-0000-4000-8000-000000000001';
 memory.set(`peefit:chat-draft:legacy:${legacyId}`,'Saved before upgrade');memory.set(`peefit:chat-draft:other:${legacyId}`,'Other account');
 const migrated=new LocalChatInbox({...storage,getAllKeys:async()=>[...memory.keys()]});rows=await migrated.merge('legacy',[]);assert.equal(rows.length,1);assert.equal(rows[0].lastMessage,'Saved before upgrade');
 const {chatCompareNames}=load('src/utils/chatLocalization.ts',{'../i18n':{resolvedLanguage:'en'},'../data/translations/en.json':{}},{Intl:{Collator:undefined}});assert.ok(chatCompareNames('a','b')<0);
 const {ReliableInbox}=load('src/data/chatReliability.ts',{'../utils/chatSendError':load('src/utils/chatSendError.ts')});
 const inbox=new ReliableInbox('owner',{storage,load:async()=>{throw Error('offline');},local:rows=>index.merge('owner',rows),subscribe:()=>()=>{}});await inbox.start();assert.equal(inbox.getSnapshot().threads[0].localStatus,'draft');assert.equal(inbox.getSnapshot().error,true);inbox.stop();
 let focused=0,enabled=false;const api={isScreenReaderEnabled:async()=>enabled,sendAccessibilityEvent:()=>{focused++;}};
 const {focusChatControl}=load('src/utils/chatModalFocus.ts',{'react-native':{AccessibilityInfo:api}});const ref={current:{}};await focusChatControl(ref);assert.equal(focused,0);enabled=true;await focusChatControl(ref);assert.equal(focused,1);ref.current=null;await focusChatControl(ref);assert.equal(focused,1);api.sendAccessibilityEvent=()=>{throw Error('unmounted native view');};ref.current={};await focusChatControl(ref);api.isScreenReaderEnabled=async()=>{throw Error('native unavailable');};await focusChatControl(ref);
 console.log('PASS local draft/outbox visibility, statuses, restart, account isolation, server reconciliation, clear/delete, serialized edits, offline inbox and safe modal focus');
}
run().catch(error=>{console.error(error);process.exitCode=1;});

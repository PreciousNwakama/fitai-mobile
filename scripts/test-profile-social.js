const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const compile=text=>ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
function load(file,deps){const context={exports:{},require:name=>{if(!(name in deps))throw Error(name);return deps[name];}};vm.runInNewContext(compile(fs.readFileSync(file,'utf8')),context);return context.exports;}
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const intent=load('src/utils/commentLikes.ts',{});
const writes=[],reads=[];let failed=0;
const follow=load('src/services/FollowService.ts',{'../utils/commentLikes':intent,'./SocialService':{
 setFollowing:(owner,target,desired)=>{const operation=deferred();writes.push({owner,target,desired,...operation});return operation.promise;},
 getSocialState:(owner,target)=>{const operation=deferred();reads.push({owner,target,...operation});return operation.promise;}
}});
const initial={following:false,followerCount:7,friendStatus:'none'};
function hookHarness(){
 const slots=[];let cursor=0,effects=[],focus=[],scope=['owner','target'],readQueue=[],friendQueue=[];
 const channelCallbacks=[],channels=[],removed=[];
 const react={useState(initial){const i=cursor++;slots[i]??={value:initial};return[slots[i].value,value=>{slots[i].value=typeof value==='function'?value(slots[i].value):value;}];},useRef(initial){const i=cursor++;return slots[i]??={current:initial};},useCallback(fn,deps){const i=cursor++;if(!slots[i]||deps.some((d,j)=>d!==slots[i].deps[j]))slots[i]={deps,fn};return slots[i].fn;},useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((d,j)=>d!==old.deps[j]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}};
 const client={channel(name){const entry={name,subscribed:false,on(_event,filter,cb){assert.equal(this.subscribed,false);channelCallbacks.push({filter,cb});return this;},subscribe(cb){this.subscribed=true;this.status=cb;return this;}};channels.push(entry);return entry;},removeChannel:channel=>removed.push(channel)};
 const hook=load('src/hooks/useProfileSocial.ts',{'react':react,'@react-navigation/native':{useFocusEffect:fn=>react.useEffect(fn,[fn])},'react-native':{AppState:{addEventListener:()=>({remove(){}})}},'../lib/supabase':{supabase:client},'../services/FollowService':{
 subscribeFollows:()=>()=>{},mergeFollow:(_owner,_target,following,followers)=>({following,followers}),requestFollow(){},readSocialState:()=>{const op=deferred();readQueue.push(op);return op.promise;}
 },'../services/SocialService':{sendFriendRequest:(...args)=>{const op=deferred();friendQueue.push({...op,args});return op.promise;},respondFriendRequest:(...args)=>{const op=deferred();friendQueue.push({...op,args});return op.promise;}}});
 return {render(){cursor=0;effects=[];const value=hook.useProfileSocial(...scope);effects.forEach(fn=>fn());return value;},switch(owner,target){scope=[owner,target];},readQueue,friendQueue,channels,removed,channelCallbacks};
}
(async()=>{
 let notices=0;const off=follow.subscribeFollows(owner=>{assert.equal(owner,'a');notices++;});
 follow.requestFollow('a','b',false,true,()=>failed++);
 assert.equal(follow.mergeFollow('a','b',false,7).following,true);assert.equal(follow.mergeFollow('a','b',false,7).followers,8);assert.equal(writes.length,1);
 follow.requestFollow('a','b',false,false,()=>failed++);assert.equal(writes.length,1);assert.equal(follow.mergeFollow('a','b',false,7).followers,7);
 writes[0].resolve();await flush();assert.equal(writes.length,2);assert.equal(writes[1].desired,false);
 writes[1].reject(Error('offline'));await flush();assert.equal(failed,1);assert.equal(follow.mergeFollow('a','b',false,7).following,true);assert.equal(follow.mergeFollow('a','b',false,7).followers,8);
 assert.equal(follow.mergeFollow('other','b',false,0).following,false,'Account state isolated');
 follow.requestFollow('a','b',false,false,()=>failed++);writes[2].resolve();await flush();assert.equal(follow.mergeFollow('a','b',false,7).following,false);
 // A fresh state read retires the intent without reverting stale visible feed rows.
 const read=follow.readSocialState('a','b');reads[0].resolve({...initial,following:false});await read;
 assert.equal(follow.mergeFollow('a','b',true,8).following,false);assert.equal(follow.mergeFollow('a','b',true,8).followers,7);
 const stale=follow.readSocialState('a','b');follow.requestFollow('a','b',false,true,()=>failed++);reads[1].resolve(initial);await stale;
 assert.equal(follow.mergeFollow('a','b',false,7).following,true,'In-flight read cannot clear newer intent');writes[3].resolve();await flush();assert.ok(notices>4);off();
 const h=hookHarness();let state=h.render();assert.equal(state.ready,false);h.readQueue[0].reject(Error('network'));await flush();state=h.render();assert.equal(state.error,true);assert.equal(state.ready,false,'Lookup failure is not a fabricated no-friend state');
 const retry=state.refresh();h.readQueue[1].resolve(initial);await retry;state=h.render();assert.equal(state.ready,true);assert.equal(state.error,false);
 const request=state.friendAction();assert.equal(h.friendQueue.length,1);state=h.render();assert.equal(state.state.friendStatus,'pending_sent');assert.equal(state.busy,true);
 await state.friendAction();assert.equal(h.friendQueue.length,1,'Duplicate request prevented');h.friendQueue[0].reject(Error('offline'));await request;state=h.render();assert.equal(state.state.friendStatus,'none');assert.equal(state.error,true);
 const retryRequest=state.friendAction();h.friendQueue[1].resolve({...initial,friendStatus:'pending_sent',friendRequestId:'request'});await retryRequest;state=h.render();assert.equal(state.state.friendStatus,'pending_sent');
 // Account change rejects late mutations and late lookups.
 const oldRefresh=state.refresh();h.switch('other','target');h.render();h.readQueue[2].resolve({...initial,friendStatus:'accepted'});await oldRefresh;state=h.render();assert.equal(state.ready,false);
 h.readQueue[3].resolve({...initial,friendStatus:'pending_received',friendRequestId:'incoming'});await flush();state=h.render();assert.equal(state.state.friendStatus,'pending_received');
 const accept=state.friendAction('accepted');assert.deepEqual(h.friendQueue[2].args,['incoming','other','accepted']);h.friendQueue[2].resolve({...initial,friendStatus:'accepted',friendRequestId:'incoming'});await accept;assert.equal(h.render().state.friendStatus,'accepted');
 const refreshIncoming=h.render().refresh();h.readQueue[4].resolve({...initial,friendStatus:'pending_received',friendRequestId:'next'});await refreshIncoming;
 const decline=h.render().friendAction('declined');assert.deepEqual(h.friendQueue[3].args,['next','other','declined']);h.switch('other','different-profile');h.render();h.friendQueue[3].resolve({...initial,friendStatus:'declined'});await decline;assert.equal(h.render().state,undefined);
 assert.equal(h.removed.length,2);assert.equal(new Set(h.channels.map(c=>c.name)).size,3);const priorReads=h.readQueue.length;h.channelCallbacks[0].cb();assert.equal(h.readQueue.length,priorReads,'Unmounted realtime callback ignored');
 // The service rejects RPC failures and account changes instead of reporting success.
 let account='a',rpcCalls=[];const social=load('src/services/SocialService.ts',{'../lib/supabase':{supabase:{rpc:async(name,args)=>{rpcCalls.push({name,args});return{data:initial,error:null};},auth:{getUser:async()=>({data:{user:{id:account}}})}}}});
 await social.setFollowing('a','b',true);assert.equal(rpcCalls[0].name,'set_peefit_follow');assert.equal(rpcCalls[0].args.desired,true);assert.equal(rpcCalls[0].args.expected_user,'a');account='changed';await assert.rejects(social.sendFriendRequest('a','b'),/Account changed/);
 const broken=load('src/services/SocialService.ts',{'../lib/supabase':{supabase:{rpc:async()=>({error:Error('denied')})}}});await assert.rejects(broken.getSocialState('a','b'),/denied/);
 for(const lang of ['en','de','es','fr','hi','it','ko','pl','ru','tr','zh']){const copy=JSON.parse(fs.readFileSync(`src/data/translations/${lang}.json`,'utf8')).socialActions;assert.equal(Object.keys(copy).length,10);for(const value of Object.values(copy))assert.ok(typeof value==='string'&&value.length>0);}
 console.log('PASS profile social: immediate Follow/count, serialized desired states, rollback/retry, shared reconciliation, stale reads, account isolation, lookup failures, pending/accept/decline, stale navigation, exact realtime cleanup, server-error propagation and 11-language copy.');
})().catch(error=>{console.error(error);process.exitCode=1;});

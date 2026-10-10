const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const tick=async()=>{for(let i=0;i<20;i++)await new Promise(resolve=>setImmediate(resolve));};
function fixture(user='account-a'){
  let state,roster={title:'Training',members:[{id:'alice',name:'Alice',avatarUrl:'alice.jpg',role:'owner'},{id:'bob',name:'Bob',alias:'Coach B',role:'member'}]},fail=false,calls=0;
  const effects=[],events={},disk=new Map(),refs=[],cleanups=[];let refIndex=0;
  const dependencies={
    "../services/GroupManagementService":{listenGroupRevocation:(_,__,fn)=>{events.revoked=fn;return()=>{};}},
    react:{useState:initial=>{state??=initial;return[state,value=>{state=value;}];},useRef:initial=>refs[refIndex++]??(refs[refIndex-1]={current:initial}),useEffect:fn=>effects.push(fn),useCallback:fn=>fn},
    '@react-navigation/native':{useFocusEffect:fn=>{events.focus=fn;}},
    'react-native':{AppState:{currentState:'active',addEventListener:(_,fn)=>{events.foreground=fn;return{remove:()=>{}};}}},
    '@react-native-async-storage/async-storage':{getItem:async key=>disk.get(key)||null,setItem:async(key,value)=>disk.set(key,value),removeItem:async key=>disk.delete(key)},
    '../services/ChatCreationService':{loadChatGroup:async()=>{calls++;if(fail)throw Error('offline');return roster;}},
    '../services/MessagingService':{loadPublicChatProfile:async id=>({id,name:'Former sender',avatarUrl:'former.jpg'})},
    '../lib/supabase':{supabase:{channel:()=>{const channel={on:(_,filter,fn)=>{events[filter.table]=fn;return channel;},subscribe:fn=>{events.connected=fn;return channel;}};return channel;},removeChannel:()=>{}}}
  };
  const module={exports:{}};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/data/useGroupConversation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{module,exports:module.exports,require:name=>dependencies[name],setInterval:fn=>{events.poll=fn;return 1;},clearInterval:()=>{}});
  const render=(actor=user)=>{refIndex=0;return module.exports.useGroupConversation('thread',actor,true,['alice','bob','former']);};
  render();for(const effect of effects.splice(0)){const cleanup=effect();if(cleanup)cleanups.push(cleanup);}
  return {disk,events,render,get state(){return state;},get calls(){return calls;},set roster(value){roster=value;},set fail(value){fail=value;},stop:()=>cleanups.forEach(fn=>fn())};
}
(async()=>{
  const f=fixture();await tick();assert.equal(f.state.group.members.length,2);assert.equal(f.state.identities.bob.alias,'Coach B');assert.equal(f.state.identities.alice.avatarUrl,'alice.jpg');assert.equal(f.state.identities.former.name,'Former sender');
  f.roster={title:'Renamed',members:[{id:'alice',name:'Alice updated',avatarUrl:'new.jpg',role:'owner'}]};f.events.message_thread_members();await tick();assert.equal(f.state.group.members.length,1);assert.equal(f.state.identities.bob.name,'Bob');assert.equal(f.state.identities.alice.avatarUrl,'new.jpg');
  const before=f.calls;f.events.focus();f.events.foreground('active');f.events.connected('SUBSCRIBED');await tick();assert.ok(f.calls>before);
  f.fail=true;f.events.poll();await tick();assert.equal(f.state.group.title,'Renamed');assert.equal(f.render('account-b').group,null,'Other accounts cannot see retained metadata');assert.equal(Object.keys(f.render('account-b').identities).length,0);
  const cached=JSON.parse(f.disk.get('peefit:group-identities:v1:account-a:thread'));assert.equal(cached.bob.name,'Bob');
  await f.events.revoked();assert.equal(f.state.group,null);assert.equal(Object.keys(f.state.identities).length,0);assert.equal(f.disk.has("peefit:group-identities:v1:account-a:thread"),false);
  f.stop();const stopped=f.calls;f.events.foreground('active');await tick();assert.equal(f.calls,stopped);
  console.log('PASS group conversation: avatars/aliases, former senders, live count/name refresh, focus/foreground/reconnect, offline retention, account isolation and cleanup.');
})().catch(error=>{console.error(error);process.exitCode=1;});

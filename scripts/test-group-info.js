const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const tick=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
const rows=Array.from({length:250},(_,i)=>({id:String(i),name:`Person ${i}`,role:i===0?'owner':i===1?'admin':'member'}));
function setup(all=false){
  const effects=[],timers=[],refs=[],calls=[],events={};let state,index=0,user={id:'actor'},loader;
  const deps={
    react:{useState:value=>{state??=value;return[state,next=>{state=next;}];},useRef:value=>refs[index++]??(refs[index-1]={current:value}),useEffect:fn=>effects.push(fn),useCallback:fn=>fn},
    '@react-navigation/native':{useFocusEffect:fn=>{events.focus=fn;}},
    'react-native':{StyleSheet:{create:x=>x},AppState:{addEventListener:(_,fn)=>{events.foreground=fn;return{remove:()=>{}};}}},
    'react-native-safe-area-context':{},'lucide-react-native':{},'react-i18next':{},'../data/auth':{useAuth:()=>({user})},
    '../theme/chatPalette':{chatPalette:{}},'../utils/avatar':{},
    '../utils/chatLocalization':{chatT:key=>key,chatDirectoryInitial:name=>name[0].toUpperCase(),chatCompareNames:(a,b)=>a.localeCompare(b)},
    '../services/ChatCreationService':{loadChatGroupMemberPage:async(thread,query,offset,size)=>{calls.push({thread,query,offset,size});if(loader)return loader(thread,query,offset,size);const members=rows.slice(offset,offset+size);return{title:'Group',total:250,matching:250,members,nextOffset:offset+members.length<250?offset+members.length:null};}},
    '../lib/supabase':{supabase:{channel:()=>{const channel={on:(_,filter,fn)=>{events[filter.table]=fn;return channel;},subscribe:()=>{}};return channel;},removeChannel:()=>{}}},
    'react/jsx-runtime':{jsx:()=>{},jsxs:()=>{}}
  };
  const module={exports:{}};const source=fs.readFileSync('src/screens/GroupInfoScreen.tsx','utf8').replace('function useMemberPages(','export function useMemberPages(');
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{module,exports:module.exports,require:name=>deps[name],setTimeout:fn=>{timers.push(fn);return 1;},clearTimeout:()=>{},setInterval:()=>1,clearInterval:()=>{}});
  const render=(query='')=>{index=0;return module.exports.useMemberPages('thread',query,all);};render();const cleanups=effects.splice(0).map(fn=>fn());timers.splice(0).forEach(fn=>fn());
  return{render,calls,events,exports:module.exports,get state(){return state;},set loader(value){loader=value;},set user(value){user=value;},stop:()=>cleanups.forEach(fn=>fn?.())};
}
(async()=>{
  const grid=setup();await tick();assert.equal(grid.state.page.members.length,19);assert.equal(grid.state.page.nextOffset,19);
  grid.render().more();grid.render().more();await tick();assert.equal(grid.state.page.members.length,59);assert.equal(grid.calls.length,2,'Duplicate end events do not duplicate pages');assert.equal(new Set(grid.state.page.members.map(m=>m.id)).size,59);
  grid.events.focus();await tick();assert.equal(grid.state.page.members.length,59,'Refreshing preserves the expanded loaded range');
  grid.loader=async()=>{throw Error('offline');};grid.events.focus();await tick();assert.equal(grid.state.error,true);assert.equal(grid.state.page.members.length,59,'Offline refresh keeps loaded rows');
  grid.loader=async()=>{throw {code:'42501'};};grid.events.message_thread_members();await tick();assert.equal(grid.state.page,undefined,'Permission rejection removes visible roster');grid.stop();
  const directory=setup(true);await tick();assert.equal(directory.state.page.members.length,250);assert.equal(directory.calls.length,3);assert.ok(directory.calls.every(call=>call.size===100));
  const sections=directory.exports.groupMemberSections([{id:'a',name:'Alice',role:'member'},{id:'b',name:'Bob',alias:'Coach',role:'admin'},{id:'c',name:'Zoë',role:'owner'},{id:'d',name:'李',role:'member'}]);assert.equal(sections[0].key,'owner');assert.equal(sections[1].key,'admin');assert.equal(directory.exports.groupMemberName(sections[1].data[0]),'Coach');assert.ok(sections.some(section=>section.key==='李'));
  const old=directory.state.page;assert.equal(directory.render('new query').page,undefined,'New searches never expose stale rows');directory.user={id:'another'};assert.equal(directory.render().page,undefined,'New accounts never expose prior rows');directory.stop();
  const pending=setup();await tick();let resolve;pending.loader=()=>new Promise(done=>{resolve=done;});pending.events.focus();pending.stop();resolve({...old,title:'Late'});await tick();assert.notEqual(pending.state.page.title,'Late');
  console.log('PASS group info: paged expansion, concurrent paging, complete virtualized directory, role/alias/Unicode sections, offline recovery, access rejection, stale search/account isolation and cleanup.');
})().catch(error=>{console.error(error);process.exitCode=1;});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const {RealtimeClient} = require('@supabase/realtime-js');
const client = new RealtimeClient('wss://fixture.invalid/socket', {params:{apikey:'fixture'}, timeout:1});
// Use the installed SDK's real channel cache, callback registration and subscribe
// lifecycle, without opening a network connection to a fixture endpoint.
client.connect = () => {};
const filter = {event:'*',schema:'public',table:'message_thread_members'};
client.channel('collision').on('postgres_changes',filter,()=>{}).subscribe();
assert.throws(()=>client.channel('collision').on('postgres_changes',filter,()=>{}), /after `subscribe/);
let loads = 0;
let account = 'account-a';
const effects = [], states = [];
const dependencies = {
  react:{useEffect:fn=>effects.push(fn),useCallback:fn=>fn,useRef:initial=>({current:initial}),useState:initial=>[initial,next=>states.push(next)]},
  '@react-navigation/native':{useFocusEffect:()=>{},useNavigation:()=>({popTo:()=>{}})},
  'react-native':{Alert:{alert:()=>{}},AppState:{currentState:'active',addEventListener:()=>({remove:()=>{}})}},
  './auth':{useAuth:()=>({user:{id:account}})},
  '../lib/supabase':{supabase:client},
  '../services/GroupManagementService':{loadGroupManagement:async()=>{loads++;return {name:'Group'};},claimGroupAccessNotice:()=>false,revokeLocalGroup:async()=>{}},
  '../utils/chatLocalization':{chatT:key=>key},
};
const moduleFixture={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/data/useGroupManagement.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
  module:moduleFixture,exports:moduleFixture.exports,require:name=>dependencies[name],setInterval:()=>1,clearInterval:()=>{},
});
const mount=()=>{moduleFixture.exports.useGroupManagement('thread');return effects.shift()();};
(async()=>{
  const stopA=mount(), stopB=mount();
  const channels=client.getChannels().filter(channel=>channel.topic.includes('group-management:'));
  assert.equal(channels.length,2);
  assert.notEqual(channels[0],channels[1]);
  assert.notEqual(channels[0].topic,channels[1].topic);
  await new Promise(resolve=>setImmediate(resolve));
  const staleCallback=channels[0].bindings.postgres_changes[0].callback;
  stopA();
  const stopC=mount(); // Remount while asynchronous SDK removal is still pending.
  assert.equal(new Set(client.getChannels().map(channel=>channel.topic)).size,client.getChannels().length);
  const before=loads;
  staleCallback({new:{}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loads,before,'Unmounted callbacks cannot load or publish');
  channels[1].bindings.postgres_changes[0].callback({new:{}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loads,before+1,'Removing one subscriber preserves the other');
  stopB();stopC();account='account-b';const stopD=mount();
  const accountChannel=client.getChannels().find(channel=>channel.topic.includes('group-management:account-b:'));
  assert.ok(accountChannel,'Account switch owns a separate channel');
  const switchedLoads=loads;staleCallback({new:{}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loads,switchedLoads,'Old account callbacks stay inactive');
  stopD();client.disconnect();
  console.log('PASS installed realtime SDK: original collision reproduced; concurrent subscribers, pending-cleanup remount, isolated cleanup and stale callbacks.');
  // Offline join/rejoin timers belong to the SDK; terminate this socket-free fixture.
  process.exit(0);
})().catch(error=>{console.error(error);client.disconnect();process.exit(1);});

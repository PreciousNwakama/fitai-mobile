const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const compile=file=>ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const jsx=(type,props)=>({type,props}),requests=[],slots=[];let cursor=0,effects=[],timers=[],owner='account-a',opened;
const react={useRef:value=>{const i=cursor++;return slots[i]??(slots[i]={current:value});},useState:value=>{const i=cursor++;if(!(i in slots))slots[i]=value;return[slots[i],next=>slots[i]=typeof next==='function'?next(slots[i]):next];},useEffect:(fn,deps)=>{const i=cursor++;if(JSON.stringify(slots[i]?.deps)!==JSON.stringify(deps)){slots[i]?.cleanup?.();slots[i]={deps};effects.push(()=>slots[i].cleanup=fn());}}};
const output={},normalize=value=>value.trim().replace(/^@/,'').trim();
vm.runInNewContext(compile('src/screens/PeopleSearchScreen.tsx'),{exports:output,AbortController,setTimeout:fn=>{const job={fn};timers.push(job);return job;},clearTimeout:job=>{job.cancelled=true;},require:name=>{
 if(name==='react')return react;if(name==='react/jsx-runtime')return{jsx,jsxs:jsx};
 if(name==='react-native')return Object.fromEntries(['ActivityIndicator','FlatList','Pressable','Text','TextInput','View'].map(x=>[x,x]));
 if(name.includes('safe-area'))return{SafeAreaView:'SafeAreaView'};
 if(name.includes('lucide'))return{ChevronLeft:'ChevronLeft',Search:'Search',X:'X'};
 if(name==='react-i18next')return{useTranslation:()=>({t:key=>key})};
 if(name==='@react-navigation/native')return{useNavigation:()=>({navigate:(screen,args)=>opened={screen,args},goBack:()=>{}})};
 if(name.includes('/auth'))return{useAuth:()=>({user:{id:owner}})};
 if(name.includes('PeopleSearchService'))return{normalizePeopleQuery:normalize,searchPeople:(q,page,signal)=>new Promise((resolve,reject)=>requests.push({q,page,signal,resolve,reject}))};
 if(name.includes('chatLocalization'))return{chatT:key=>key};
 if(name.includes('chatPalette'))return{chatPalette:{}};
 return{ProfileAvatar:'ProfileAvatar'};
}});
function flatten(tree,list=[]){if(Array.isArray(tree))tree.forEach(x=>flatten(x,list));else if(tree?.props){list.push(tree);flatten(tree.props.children,list);}return list;}
function render(){cursor=0;const tree=output.PeopleSearchScreen();effects.splice(0).forEach(fn=>fn());return tree;}
function input(value){flatten(render()).find(x=>x.type==='TextInput').props.onChangeText(value);render();}
function tick(){timers.splice(0).forEach(job=>{if(!job.cancelled)job.fn();});}
function list(){return flatten(render()).find(x=>x.type==='FlatList').props;}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 render();input('a');tick();assert.equal(requests.length,0);
 input('al');input('@alice');tick();assert.equal(requests.length,1);assert.equal(requests[0].q,'alice');
 input('bob');tick();assert.equal(requests[0].signal.aborted,true);
 requests[0].resolve([{id:'stale',name:'Old'}]);await settle();assert.equal(list().data.length,0);
 const people=Array.from({length:30},(_,i)=>({id:String(i),name:`Bob ${i}`,handle:`bob${i}`}));requests[1].resolve(people);await settle();assert.equal(list().data.length,30);
 list().renderItem({item:people[0]}).props.onPress();assert.equal(opened.screen,'UserProfile');assert.equal(opened.args.userId,'0');
 flatten(list().ListFooterComponent).find(x=>x.type==='Pressable').props.onPress();render();tick();assert.equal(requests[2].page,30);
 requests[2].reject(Error('network'));await settle();assert.equal(list().data.length,30);
 flatten(list().ListFooterComponent).find(x=>x.type==='Pressable').props.onPress();render();tick();assert.equal(requests[3].page,30);requests[3].resolve([{id:'last',name:'Bob Last'}]);await settle();assert.equal(list().data.length,31);
 input('charlie');tick();owner='account-b';render();assert.equal(list().data.length,0);requests[4].resolve([{id:'old-account',name:'Wrong'}]);await settle();assert.equal(list().data.length,0);
 const exported={};let rpcArgs,seenSignal;vm.runInNewContext(compile('src/services/PeopleSearchService.ts'),{exports:exported,require:()=>({supabase:{rpc:(name,args)=>{rpcArgs={name,args};return{abortSignal:signal=>{seenSignal=signal;return Promise.resolve({data:[{id:'x',full_name:'Name',handle:'name',avatar_url:null}],error:null});}};}}})});
 const signal=new AbortController().signal,rows=await exported.searchPeople(' @name ',30,signal);assert.equal(rpcArgs.name,'search_peefit_people');assert.equal(rpcArgs.args.search_term,'name');assert.equal(rpcArgs.args.page_offset,30);assert.equal(seenSignal,signal);assert.equal(rows[0].name,'Name');
 const sheet=fs.readFileSync('src/screens/HubScreen/components/HubCreateSheet.tsx','utf8');assert.ok(sheet.includes('id: "people"'));assert.ok(fs.readFileSync('src/screens/HubScreen/index.tsx','utf8').includes('navigation.navigate("PeopleSearch")'));
 console.log('PASS people search: debounce, abort, stale search/account protection, pagination/retry, result identity/profile navigation, RPC payload and HUB entry.');
})().catch(error=>{console.error(error);process.exitCode=1;});

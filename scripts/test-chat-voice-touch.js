const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript');
const compile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const core={exports:{}};vm.runInNewContext(compile(fs.readFileSync('src/data/voiceRecording.ts','utf8')),core);
const source=ts.createSourceFile('voice.tsx',fs.readFileSync('src/components/chat/NativeChatVoice.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const component=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='NativeVoiceComposer');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 let cursor=0,effects=[],records=0,sends=0,permission=async()=>({granted:true}),prepare=async()=>{};
 const slots=[],jsx=(type,props)=>({type,props});
 const recorder={uri:'file:///voice.m4a',record:()=>records++,prepareToRecordAsync:()=>prepare(),getStatus:()=>({durationMillis:3000}),stop:async()=>{}};
 const context={exports:{},...core.exports,require:()=>({jsx,jsxs:jsx}),useTranslation:()=>{},useIsFocused:()=>true,
 useRef:initial=>{const i=cursor++;return slots[i]??={current:initial};},useState:initial=>{const i=cursor++;slots[i]??={value:initial};return[slots[i].value,value=>slots[i].value=typeof value==='function'?value(slots[i].value):value];},
 useEffect:(fn,deps)=>{const i=cursor++,old=slots[i];if(!old||deps.some((d,j)=>d!==old.deps[j]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});},
 useAudioRecorder:()=>recorder,useAudioRecorderState:()=>({durationMillis:0,url:recorder.uri}),RecordingPresets:{HIGH_QUALITY:{}},
 requestRecordingPermissionsAsync:()=>permission(),setAudioModeAsync:async()=>{},FileSystem:{getInfoAsync:async()=>({exists:true,size:2000}),deleteAsync:async()=>{}},
 AccessibilityInfo:{isScreenReaderEnabled:async()=>false,addEventListener:()=>({remove(){}}),announceForAccessibility(){}},AppState:{addEventListener:()=>({remove(){}})},Platform:{OS:'android'},
 claimVoiceRecording(){},ownsVoiceRecording:()=>true,releaseVoiceRecording(){},pauseVoicePlayers(){},chatT:key=>key,clock:()=>'',styles:new Proxy({},{get:()=>({})}),NativeVoicePlayer:'Player',
 View:'View',Pressable:'Pressable',Text:'Text',ActivityIndicator:'Spinner',Mic:'Mic',Square:'Square',Send:'Send',Trash2:'Trash',Linking:{}};
 vm.runInNewContext(compile('export '+component.getText(source)),context);
 function render(){cursor=0;effects=[];const tree=context.exports.NativeVoiceComposer({enabled:true,compact:true,onSend:async()=>{sends++;}});effects.forEach(fn=>fn());return tree;}
 function nodes(node,out=[]){if(Array.isArray(node))node.forEach(n=>nodes(n,out));else if(node?.props){out.push(node);nodes(node.props.children,out);}return out;}
 const button=()=>nodes(render()).find(n=>n.type==='Pressable'&&n.props.onLongPress).props;
 render();render();
 return {button,render,nodes,get records(){return records;},get sends(){return sends;},set permission(value){permission=value;},set prepare(value){prepare=value;}};
}
const down={nativeEvent:{pageX:100,touches:[{}]}},up={nativeEvent:{touches:[]}};
(async()=>{
 const tap=fixture();let ready;tap.prepare=()=>new Promise(resolve=>ready=resolve);
 let mic=tap.button();mic.onPressIn(down);mic.onPressOut(up);mic.onTouchEnd();mic.onPress();await tick();assert.equal(tap.records,0);assert.ok(ready);
 ready();await tick();assert.equal(tap.records,1);assert.equal(tap.button().accessibilityLabel,'voiceStop');
 mic=tap.button();mic.onPressIn(down);mic.onTouchEnd();mic.onPress();await tick();assert.equal(tap.sends,0);assert.ok(tap.nodes(tap.render()).some(n=>n.props?.accessibilityLabel==='voiceSend'));
 const held=fixture();mic=held.button();mic.onPressIn(down);mic.onLongPress();await tick();assert.equal(held.records,1);
 mic.onPressOut(down);await tick();assert.equal(held.sends,0,'Layout press-out while finger is down must not finish');
 mic.onTouchEnd();mic.onTouchCancel();await tick();mic.onPressOut(up);mic.onPress();await tick();assert.equal(held.sends,1,'Actual release sends once and late native cancellation does not discard it');assert.equal(held.records,1);
 const early=fixture();let grant;early.permission=()=>new Promise(resolve=>grant=resolve);mic=early.button();mic.onPressIn(down);mic.onLongPress();await tick();mic.onTouchEnd();grant({granted:true});await tick();assert.equal(early.records,0);assert.equal(early.sends,0);
 const screen=fs.readFileSync('src/screens/ChatDetailScreen.tsx','utf8');assert.ok(!screen.includes('flexWrap:"wrap",minHeight:voiceActive'));assert.ok(!screen.includes('>{recipientDisplayRole}</Text>'));
 console.log('PASS native microphone gestures: delayed tap start, tap-stop preview, layout press-out ignored, hold release sends once, early permission release never records, stable composer alignment and private subtitle removed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

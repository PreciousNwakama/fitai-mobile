const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const disk=new Map();let fail=false,alerts=0;
const jsx=(type,props)=>({type,props});
function mount(props){
 const slots=[];let cursor=0,effect,cleanup;
 const react={useRef:value=>{const i=cursor++;return slots[i]??(slots[i]={current:value});},useState:value=>{const i=cursor++;if(!(i in slots))slots[i]=value;return[slots[i],next=>slots[i]=next];},useEffect:(fn,deps)=>{const i=cursor++;if(JSON.stringify(slots[i])!==JSON.stringify(deps)){slots[i]=deps;effect=fn;}}};
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/chat/GroupNoticeBanner.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>name==='react'?react:name==='react/jsx-runtime'?{jsx,jsxs:jsx}:name.includes('async-storage')?{__esModule:true,default:{getItem:async k=>disk.get(k)??null,setItem:async(k,v)=>{if(fail)throw Error('disk');disk.set(k,v);}}}:name==='react-native'?{View:'View',Text:'Text',Pressable:'Pressable',Alert:{alert:()=>alerts++}}:name.includes('lucide')?{X:'X'}:name.includes('chatPalette')?{chatPalette:{}}:{chatT:k=>k}});
 return {render(next=props){props=next;cursor=0;const tree=exports.GroupNoticeBanner(props);if(effect){cleanup?.();cleanup=effect();effect=null;}return tree;},unmount(){cleanup?.();},key:exports.groupNoticeDismissalKey};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const base={owner:'a',group:'g',notice:'Notice',onOpen:()=>{opened++;}};let opened=0;
 let app=mount(base);assert.equal(app.render(),null);await settle();let tree=app.render();tree.props.children[0].props.onPress();assert.equal(opened,1);tree.props.children[1].props.onPress();assert.equal(app.render(),null);await settle();app.unmount();
 app=mount(base);app.render();await settle();assert.equal(app.render(),null,'Restart retains dismissal');
 app.render({...base,owner:'b'});await settle();assert.ok(app.render(),'Other account sees notice');
 app.render({...base,group:'other'});await settle();assert.ok(app.render(),'Other group sees notice');
 app.render({...base,notice:'Updated'});await settle();assert.ok(app.render(),'Changed notice reappears');
 fail=true;app.render().props.children[1].props.onPress();await settle();assert.ok(app.render(),'Failed persistence restores notice');assert.equal(alerts,1);
 assert.notEqual(app.key('a:b','c'),app.key('a','b:c'));
 console.log('PASS group notice: X action, Group Info access, restart persistence, account/group/content isolation and storage failure rollback.');
})().catch(error=>{console.error(error);process.exitCode=1;});


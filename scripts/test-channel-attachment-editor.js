const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const file='src/components/ChannelAttachmentEditor.tsx',source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),node=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='ChannelAttachmentEditor');
const state=[],jsx=(type,props)=>({type,props});let cursor=0,changes=0,keyboard=0,disabled=false;
let media=[{id:'photo-a',uri:'file:///a.jpg',type:'image'},{id:'video',uri:'file:///clip.mp4',type:'video'},{id:'photo-b',uri:'file:///b.png',type:'image'}];
const context={exports:{},require:()=>({jsx,jsxs:jsx}),useTranslation:()=>({t:(key,args)=>key+(args?.number?`:${args.number}`:'')}),useSafeAreaInsets:()=>({bottom:30}),useWindowDimensions:()=>({width:360}),useEffect:()=>{},Keyboard:{dismiss:()=>keyboard++},useState:initial=>{const i=cursor++;if(!(i in state))state[i]=initial;return[state[i],value=>state[i]=value];}};
function tags(n){if((ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n))&&ts.isIdentifier(n.tagName))context[n.tagName.text]=n.tagName.text;ts.forEachChild(n,tags);}tags(node);
vm.runInNewContext(ts.transpileModule('export '+node.getText(source),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,context);
function flatten(n,all=[]){if(Array.isArray(n))n.forEach(child=>flatten(child,all));else if(n?.props){all.push(n);flatten(n.props.children,all);}return all;}
function render(){cursor=0;return context.exports.ChannelAttachmentEditor({media,disabled,onChange:next=>{media=next;changes++;}});}
function open(i){const trigger=flatten(render()).find(n=>n.props.accessibilityLabel===`channelComposer.attachmentOptions:${i}`);assert.ok(trigger);trigger.props.onPress();}
function menu(){return flatten(render()).find(n=>n.type==='Modal'&&n.props.transparent);}
function action(name){return flatten(menu()).find(n=>n.type==='Pressable'&&flatten(n).some(c=>c.props.children===`channelComposer.${name}`));}
assert.equal(flatten(render()).filter(n=>n.props.accessibilityLabel?.startsWith('channelComposer.attachmentOptions:')).length,3);
assert.ok(!flatten(render()).some(n=>n.type==='ChannelPostMedia'),'No permanently expanded preview');
open(1);assert.equal(keyboard,1);assert.equal(action('earlier').props.disabled,true);action('earlier').props.onPress();assert.equal(changes,0);
open(2);assert.equal(action('earlier').props.disabled,false);action('earlier').props.onPress();assert.equal(media[0].id,'video');assert.equal(media[0].uri,'file:///clip.mp4');assert.equal(menu().props.visible,false);
open(3);assert.equal(action('later').props.disabled,true);action('preview').props.onPress();let viewer=flatten(render()).find(n=>n.type==='ChannelPostMedia');assert.equal(viewer.props.items[0].uri,'file:///b.png');assert.equal(viewer.props.play,true);
const previewModal=flatten(render()).find(n=>n.type==='Modal'&&!n.props.transparent);previewModal.props.onRequestClose();assert.ok(!flatten(render()).some(n=>n.type==='ChannelPostMedia'));
open(1);menu().props.onRequestClose();assert.equal(menu().props.visible,false);assert.equal(changes,1);
open(2);action('remove').props.onPress();assert.equal(media.length,2);assert.equal(media[0].id,'video');assert.equal(media[1].id,'photo-b');
open(1);disabled=true;assert.equal(menu().props.visible,false);action('remove').props.onPress();assert.equal(media.length,2);disabled=false;
open(1);media=media.filter(item=>item.id!=='video');assert.equal(menu().props.visible,false);action('remove').props.onPress();assert.equal(media.length,1);
console.log('PASS production attachment editor: one menu per item, mixed media/order, boundary guards, preview lifecycle, Back dismissal, disabled and stale-item actions; no inline expanded preview.');

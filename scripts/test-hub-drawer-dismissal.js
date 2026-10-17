const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const jsx=(type,props)=>({type,props});
const flatten=(node,rows=[])=>{if(Array.isArray(node))node.forEach(child=>flatten(child,rows));else if(node?.props){rows.push(node);flatten(node.props.children,rows);}return rows;};
function production(file,name,context){
 const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const node=source.statements.find(item=>ts.isFunctionDeclaration(item)&&item.name?.text===name);assert.ok(node);
 const tags=n=>{if((ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n))&&ts.isIdentifier(n.tagName)&&!(n.tagName.text in context))context[n.tagName.text]=n.tagName.text;ts.forEachChild(n,tags);};tags(node);
 context.exports={};context.require=()=>({jsx,jsxs:jsx});vm.runInNewContext(ts.transpileModule('export '+node.getText(source),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,context);return context.exports[name];
}
const state=['Retained caption',{scope:'friends'},false,false,[{type:'video',uri:'file:///clip.mov'}],false,{completed:0,total:0}],refs=[];let si=0,ri=0,closed=0,alerts=0,input;
const base={AbortController,Math,Platform:{OS:'android'},useSafeAreaInsets:()=>({bottom:34}),styles:new Proxy({},{get:()=>({})}),colors:{primary:'purple'},chatT:key=>key,useTranslation:()=>({t:key=>key}),useEffect:()=>{},useState:initial=>{const i=si++;if(!(i in state))state[i]=initial;return[state[i],value=>state[i]=typeof value==='function'?value(state[i]):value];},useRef:initial=>{const i=ri++;return refs[i]??(refs[i]={current:initial});},MAX_POST_MEDIA:10,postPublicationErrorMessage:()=> 'retry',Alert:{alert:()=>alerts++}};
const composer=production('src/screens/HubScreen/index.tsx','PrivacyComposerSheet',base);
let publish;
const render=()=>{si=ri=0;return composer({visible:true,defaultAudience:{scope:'friends'},canPublishPremium:true,onClose:()=>closed++,onPost:value=>{input=value;return new Promise((resolve,reject)=>{publish={resolve,reject};value.preparationSignal.addEventListener('abort',()=>reject(Object.assign(Error('cancelled'),{code:'MEDIA_CANCELLED'})));});}});};
const button=tree=>flatten(tree).find(node=>node.props.onPress&&flatten(node).some(child=>child.props.children==='Post to Hub'));
const tick=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
(async()=>{
 render().props.onClose();assert.equal(closed,1);assert.equal(state[0],'Retained caption');assert.equal(state[4][0].uri,'file:///clip.mov');
 button(render()).props.onPress();render().props.onClose();await tick();assert.equal(input.preparationSignal.aborted,true);assert.equal(closed,2);assert.equal(alerts,0);assert.equal(state[0],'Retained caption');assert.equal(state[4].length,1);
 button(render()).props.onPress();input.onPublishing();render().props.onClose();assert.equal(closed,2,'Cannot dismiss a committing publication');assert.equal(input.preparationSignal.aborted,false);publish.resolve();await tick();assert.equal(state[0],'');assert.equal(state[4].length,0);
 let nativeClosed=0;const sheet=production('src/screens/HubScreen/index.tsx','Sheet',{...base});
 const tree=sheet({visible:true,onClose:()=>nativeClosed++,children:'content'}),rows=flatten(tree);
 tree.props.onRequestClose();rows.find(node=>node.type==='Pressable').props.onPress();rows.find(node=>node.type==='DrawerCloseButton').props.onPress();assert.equal(nativeClosed,3,'Back, outside tap and Close use the same dismissal');
 assert.ok(rows.some(node=>Array.isArray(node.props.style)&&node.props.style.some(style=>style?.paddingBottom===54)),'Sheet clears Android navigation inset');
 assert.equal(rows.find(node=>node.type==='KeyboardAvoidingView').props.behavior,'height');
 const create=production('src/screens/HubScreen/components/HubCreateSheet.tsx','HubCreateSheet',{...base,Grid3X3:'Grid',ImagePlus:'Image',Radio:'Radio',hubFeatureVisible:kind=>kind!=='live'});
 const menu=flatten(create({visible:true,onClose:()=>{},onSelect:()=>{}}));assert.ok(menu.some(node=>node.type==='ScrollView'&&node.props.contentContainerStyle.some(style=>style?.paddingBottom===54)),'Create options scroll above navigation inset');
 console.log('PASS production HUB drawers: retained caption/video, cancel without false failure, commit guard, successful reset, all dismissal routes, Android inset and scrollable Create options.');
})().catch(error=>{console.error(error);process.exitCode=1;});

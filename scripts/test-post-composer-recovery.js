const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const source=ts.createSourceFile('HubScreen.tsx',fs.readFileSync('src/screens/HubScreen/index.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const composer=source.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='PrivacyComposerSheet');
assert.ok(composer);
const jsx=(type,props)=>({type,props}),state=['Ten photos',{scope:'only_me'},true,false,Array.from({length:10},(_,index)=>({type:'image',uri:`file:///photo${index}.jpg`})),false,{completed:0,total:0}],refs=[];let stateIndex=0,refIndex=0,alert,closed=0,submitted;
const context={exports:{},AbortController,require:()=>({jsx,jsxs:jsx}),useTranslation:()=>({t:key=>key}),useState:initial=>{const index=stateIndex++;if(!(index in state))state[index]=initial;return [state[index],value=>state[index]=typeof value==='function'?value(state[index]):value];},useRef:initial=>{const index=refIndex++;return refs[index]??(refs[index]={current:initial});},useEffect:()=>{},MAX_POST_MEDIA:10,chatT:key=>key,postPublicationErrorMessage:()=> 'postPublishRetry',Alert:{alert:(...args)=>{alert=args;}},colors:{primary:'purple'},styles:new Proxy({},{get:()=>({})})};
function visit(node){if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&ts.isIdentifier(node.tagName))context[node.tagName.text]=node.tagName.text;ts.forEachChild(node,visit);}visit(composer);
vm.runInNewContext(ts.transpileModule('export '+composer.getText(source),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,context);
function render(){stateIndex=0;refIndex=0;return context.exports.PrivacyComposerSheet({visible:true,canPublishPremium:true,defaultAudience:{scope:'friends'},onClose:()=>closed++,onPost:async value=>{submitted=value;throw Error('raw constraint error');}});}
function flatten(node,rows=[]){if(Array.isArray(node)){node.forEach(item=>flatten(item,rows));return rows;}if(node?.props){rows.push(node);flatten(node.props.children,rows);}return rows;}
(async()=>{
 const tree=render(),button=flatten(tree).find(node=>typeof node.props.onPress==='function'&&flatten(node).some(child=>child.props.children==='Post to Hub'));
 assert.ok(button,'Find real composer publish button');button.props.onPress();await Promise.resolve();await Promise.resolve();await Promise.resolve();
 assert.equal(state[0],'Ten photos');assert.equal(state[4].length,10);assert.equal(state[1].scope,'only_me');assert.equal(state[2],true);assert.equal(state[5],false);assert.equal(closed,0);assert.equal(refs[0].current,false);assert.equal(submitted.mediaUris.length,10);assert.deepEqual(alert,['postPublishTitle','postPublishRetry']);
 const reopened=render();assert.equal(reopened.props.visible,true);assert.equal(flatten(reopened).filter(node=>node.type==='TextInput')[0].props.value,'Ten photos');
 for(const videoFirst of [true,false]){
  const video={type:'video',uri:'file:///video.mov'},photos=Array.from({length:3},(_,index)=>({type:'image',uri:`file:///photo${index}.jpg`}));
  state[0]='Mixed caption';state[4]=videoFirst?[video,...photos]:[...photos,video];
  const publish=flatten(render()).find(node=>typeof node.props.onPress==='function'&&flatten(node).some(child=>child.props.children==='Post to Hub'));
  publish.props.onPress();await Promise.resolve();await Promise.resolve();await Promise.resolve();
  assert.equal(state[4].length,4);assert.equal(state[0],'Mixed caption');assert.equal(closed,0);
  assert.deepEqual(Array.from(submitted.mediaUris),state[4].map(item=>item.uri));assert.deepEqual(Array.from(submitted.mediaTypes),state[4].map(item=>item.type));
 }
 console.log('PASS production post composer: failed publication preserves description, ten ordered photos and video-first/image-first four-file selections, audience and Premium setting; keeps sheet open, releases submit lock and sanitizes error.');
})().catch(error=>{console.error(error);process.exitCode=1;});

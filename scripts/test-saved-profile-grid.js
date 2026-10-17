const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const jsx=(type,props)=>({type,props});
const flatten=(node,rows=[])=>{if(Array.isArray(node))node.forEach(child=>flatten(child,rows));else if(node?.props){rows.push(node);flatten(node.props.children,rows);}return rows;};
function production(file,name,context){
 const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const fn=source.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text===name);assert.ok(fn);
 const tags=node=>{if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&ts.isIdentifier(node.tagName))context[node.tagName.text]=node.tagName.text;ts.forEachChild(node,tags);};tags(fn);
 context.exports={};context.require=()=>({jsx,jsxs:jsx});vm.runInNewContext(ts.transpileModule('export '+fn.getText(source),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,context);return context.exports[name];
}
const post={id:'hub',authorName:'Obinna Donp',body:'Real caption',mediaItems:[{type:'image',uri:'signed://photo'},{type:'video',uri:'signed://video'}]};
const items=[{id:'hub',kind:'post',post},{id:'channel',kind:'channel_post',channelId:'channel-id',post:{...post,id:'channel',mediaItems:[{type:'video',uri:'signed://clip'}]}},{id:'missing',kind:'post',status:'unavailable',post:null},{id:'retry',kind:'post',status:'temporary',post:null}];
const state=[items,'owner',undefined,false,false,[],0,true,undefined,undefined];let index=0,scale=1,width=400;const navigations=[],removals=[],retries=[];
const context={Math,useWindowDimensions:()=>({width,fontScale:scale}),useTranslation:()=>({t:key=>key}),useNavigation:()=>({navigate:(...args)=>navigations.push(args)}),useState:initial=>{const i=index++;if(!(i in state))state[i]=initial;return[state[i],value=>state[i]=typeof value==='function'?value(state[i]):value];},useRef:value=>({current:value}),useId:()=> 'instance',useEffect:()=>{},useFocusEffect:()=>{},useCallback:fn=>fn,savedPostState:()=>true,setSavedPost:async(...args)=>removals.push(args),reloadSavedPost:async(...args)=>{retries.push(args);return null;},supabase:null,Alert:{alert:()=>{}}};
const component=production('src/components/SavedPostsCollection.tsx','SavedPostsCollection',context);
const render=(owner='owner')=>{index=0;return component({userId:owner,layout:'grid'});};
(async()=>{
 let rows=flatten(render());const tiles=rows.filter(node=>node.type==='Pressable'&&node.props.onLongPress);assert.equal(tiles.length,2);assert.ok(flatten(tiles[0]).some(node=>node.type==='Layers'));assert.ok(flatten(tiles[0]).some(node=>node.type==='Play'));assert.ok(flatten(tiles[1]).some(node=>node.type==='VideoThumbnailPreview'));
 tiles[0].props.onPress();assert.equal(state[8],'hub');tiles[1].props.onPress();assert.deepEqual(JSON.parse(JSON.stringify(navigations)),[['ChannelPostDetail',{channelId:'channel-id',postId:'channel'}]]);
 assert.ok(rows.some(node=>node.props.style?.width==='33.333333333333336%'));scale=1.5;assert.ok(flatten(render()).some(node=>node.props.style?.width==='50%'));
 const remove=rows.find(node=>node.type==='Pressable'&&flatten(node).some(child=>child.props.children==='savedPosts.remove'));remove.props.onPress();await Promise.resolve();assert.equal(removals[0][0],'owner');
 const retry=rows.find(node=>node.type==='Pressable'&&flatten(node).some(child=>child.props.children==='common.retry'));await retry.props.onPress();assert.equal(retries[0][0],'owner');
 assert.equal(flatten(render('another-account')).filter(node=>node.props.onLongPress).length,0,'Old account bookmarks never render for another owner');
 const fruitContext={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/avatar.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,fruitContext);
 let failed;const avatarContext={useState:()=>[failed,value=>failed=value],useEffect:()=>{},getFruitEmoji:fruitContext.exports.getFruitEmoji};const avatar=production('src/components/ProfileAvatar.tsx','ProfileAvatar',avatarContext);
 let tree=avatar({name:'Obinna Donp',uri:'photo'});flatten(tree).find(node=>node.type==='Image').props.onError();tree=avatar({name:'Obinna Donp',uri:'photo'});assert.ok(flatten(tree).some(node=>node.props.children===fruitContext.exports.getFruitEmoji('Obinna Donp')));assert.ok(flatten(avatar({name:'Obinna Donp',uri:'new-photo'})).some(node=>node.type==='Image'));
 console.log('PASS Saved profile grid: HUB/channel opening, album/video indicators, large text columns, unavailable removal, retry, account isolation; shared photo failure/refresh and canonical fruit fallback.');
})().catch(error=>{console.error(error);process.exitCode=1;});

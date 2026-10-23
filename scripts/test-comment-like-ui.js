const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const compile=text=>ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const utils={exports:{}};vm.runInNewContext(compile(fs.readFileSync('src/utils/commentLikes.ts','utf8')),utils);
vm.runInNewContext(compile(fs.readFileSync('src/utils/commentDeletion.ts','utf8')),utils);
const jsx=(type,props)=>({type,props});
function flatten(node,result=[]){if(Array.isArray(node))node.forEach(child=>flatten(child,result));else if(node?.props){result.push(node);flatten(node.props.children,result);}return result;}
function extract(file,name){const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);return{source,node:source.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text===name)};}
function harness(file,name,extra={}){
 const {source,node}=extract(file,name),slots=[];let index=0,effects=[];
 const context={exports:{},require:()=>({jsx,jsxs:jsx}),useState:initial=>{const i=index++;slots[i]??={value:initial};return[slots[i].value,value=>{slots[i].value=typeof value==='function'?value(slots[i].value):value;}];},
 useRef:initial=>{const i=index++;return slots[i]??={current:initial};},useCallback:fn=>fn,useMemo:fn=>fn(),useTranslation:()=>({t:key=>key}),chatT:key=>key,useFocusEffect:()=>{},
 useEffect:(fn,deps)=>{const i=index++,old=slots[i];if(!old||deps.some((dep,j)=>dep!==old.deps[j]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});},
 ...extra};
 function tags(n){if((ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n))&&ts.isIdentifier(n.tagName))context[n.tagName.text]??=n.tagName.text;ts.forEachChild(n,tags);}tags(node);
 vm.runInNewContext(compile('export '+node.getText(source)),context);
 return{render(props){index=0;effects=[];const result=context.exports[name](props);effects.forEach(fn=>fn());return result;},context};
}
const sheet='src/components/CommentsSheet.tsx';
const {source,node}=extract(sheet,'CommentsSheet'),like=node.body.statements.find(stmt=>ts.isVariableStatement(stmt)&&stmt.declarationList.declarations.some(decl=>decl.name.getText(source)==='like'));
const A={id:'A',userId:'owner',createdAt:'2026-10-20T00:00:00Z',liked:false,likes:0},B={id:'B',userId:'owner',createdAt:'2026-10-20T00:00:01Z',liked:false,likes:2},calls=[];
const local={canReact:true,exports:{},commentsRef:{current:[A,B]},likeRevision:{current:new Map()},activePostIdRef:{current:'post'},post:{id:'post'},setComments:value=>local.commentsRef.current=value,onLikeComment:(id,liked)=>{calls.push({id,liked});return Promise.resolve();},Alert:{alert:()=>{}},chatT:key=>key};
vm.runInNewContext(compile('export '+like.getText(source)),local);
let now=1000;
const row=harness(sheet,'CommentRow',{Date:{now:()=>now},age:()=>'',s:new Proxy({},{get:()=>({})})});
const props={comment:A,currentUserId:'viewer',onLike:local.exports.like};
const textPress=flatten(row.render(props)).find(element=>element.type==='Pressable'&&element.props.onPress&&element.props.children?.type==='Text');
textPress.props.onPress();now=1200;textPress.props.onPress();assert.equal(local.commentsRef.current[0].liked,true);assert.equal(local.commentsRef.current[0].likes,1);
now=1300;textPress.props.onPress();now=1500;textPress.props.onPress();assert.equal(local.commentsRef.current[0].liked,false);assert.equal(local.commentsRef.current[0].likes,0);
local.exports.like(B);local.exports.like(A);local.exports.like(A);assert.equal(local.commentsRef.current[1].liked,true);assert.equal(local.commentsRef.current[1].likes,3);assert.deepEqual(calls.map(call=>call.liked),[true,false,true,true,false]);
const button=harness(sheet,'LikeButton',{chatT:key=>key,s:{like:{},likeCount:{}}});
const buttonTree=button.render({comment:{...B,likePending:true},onPress:local.exports.like});assert.equal(buttonTree.props.disabled,false);assert.equal(buttonTree.props.accessibilityState.busy,true);assert.equal(buttonTree.props.accessibilityLabel,'commentLike');
let user={id:'owner'},requests=[],alerts=0;
const hook=harness('src/screens/HubScreen/hooks/useHubData.ts','useHubData',{...utils.exports,supabase:null,onPublicationResult:()=>()=>{},subscribeChannelManagement:()=>()=>{},subscribeChannelInbox:()=>()=>{},mergeFollow:(_owner,_target,following)=>({following}),subscribeFollows:()=>()=>{},mergePostLikes:(_owner,posts)=>posts,postLikeVersion:()=>0,requestPostLike:()=>{},subscribePostLikes:()=>()=>{},savedPostState:(_owner,_id,fallback)=>fallback,subscribeSavedPosts:()=>()=>{},setSavedPost:async()=>{},i18n:{t:key=>key},useAuth:()=>({user}),Alert:{alert:()=>alerts++},chatT:key=>key,
 setCommunityCommentLike:(id,liked,owner)=>new Promise((resolve,reject)=>requests.push({id,liked,owner,resolve,reject})),mapPost:post=>post,
 deleteCommunityComment:async()=>[{id:'post',commentItems:[B]}]});
let state=hook.render();state.setPosts([{id:'post',commentItems:[A,B]}]);state=hook.render();
state.likeComment('A',true);state.likeComment('A',false);state.likeComment('B',true);assert.equal(requests.length,2);
state=hook.render();assert.equal(state.posts[0].commentItems[0].liked,false);assert.equal(state.posts[0].commentItems[1].liked,true);
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
(async()=>{
 requests[0].resolve();await flush();assert.equal(requests.length,3);assert.equal(requests[2].liked,false);
 requests[1].resolve();requests[2].reject(Error('Offline'));await flush();state=hook.render();assert.equal(alerts,1);assert.equal(state.posts[0].commentItems[0].liked,true);assert.equal(state.posts[0].commentItems[1].liked,true);
 state.setPosts([{id:'post',commentItems:[A,B]}]);state=hook.render();assert.equal(state.posts[0].commentItems[0].liked,true,'Stale feed reload/reopened drawer preserves settled intent');
 const firstDelete=state.removeComment('A','post');assert.equal(firstDelete,state.removeComment('A','post'),'Duplicate hook calls share one operation');await firstDelete;state=hook.render();assert.equal(state.posts[0].commentItems.length,1);assert.equal(state.posts[0].commentItems[0].liked,true,'Deleting one comment retains another like');state.setPosts([{id:'post',commentItems:[A,B]}]);state=hook.render();assert.equal(state.posts[0].commentItems.length,1,'Confirmed deletion survives stale feed refresh');assert.equal(state.posts[0].comments,1);
 state.likeComment('B',false);state.likeComment('B',true);assert.equal(requests.length,4);user={id:'other'};hook.render();requests[3].resolve();await flush();assert.equal(requests.length,4,'Queued old-account writes cannot run as another user');assert.equal(alerts,1);
 let confirmation,deleteReject;
 const drawer=harness(sheet,'CommentsSheet',{useSafeAreaInsets:()=>({top:24,bottom:20}),useWindowDimensions:()=>({height:800}),PanResponder:{create:()=>({panHandlers:{}})},Platform:{OS:'android'},s:new Proxy({},{get:()=>({})}),commentDeletionIds:utils.exports.commentDeletionIds,Keyboard:{dismiss(){}},chatT:key=>key,reactions:[],setTimeout:()=>1,clearTimeout:()=>{},Alert:{alert:(...args)=>confirmation=args}});
 let drawerProps={post:{id:'post',author:'Owner',commentItems:[A,B]},currentUser:{id:'owner',name:'Owner'},onClose:()=>{},onLikeComment:async()=>{},onDeleteComment:()=>new Promise((_,reject)=>deleteReject=reject)};
 drawer.render(drawerProps);let drawerRows=flatten(drawer.render(drawerProps)),thread=drawerRows.find(row=>row.type==='CommentThread'&&row.props.comment.id==='A');
 thread.props.onDelete(thread.props.comment);flatten(drawer.render(drawerProps)).find(row=>row.type==='Pressable'&&row.props.children?.props?.children==='delete').props.onPress();drawerRows=flatten(drawer.render(drawerProps));assert.equal(drawerRows.filter(row=>row.type==='CommentThread').length,1);
 drawerProps={...drawerProps,post:{...drawerProps.post,commentItems:[A,{...B,liked:true,likes:3}]}};drawer.render(drawerProps);drawerRows=flatten(drawer.render(drawerProps));assert.equal(drawerRows.filter(row=>row.type==='CommentThread').length,1,'Late like refresh cannot resurrect a pending deletion');
 deleteReject(Error('Delete denied'));await flush();drawerRows=flatten(drawer.render(drawerProps));assert.equal(drawerRows.filter(row=>row.type==='CommentThread').length,2);assert.equal(drawerRows.find(row=>row.type==='CommentThread'&&row.props.comment.id==='B').props.comment.liked,true,'Failed deletion preserves other comment likes');
 console.log('PASS production comment UI/hook: second-tap like/unlike, immediate count/heart, enabled pending button, rapid stale-row taps, independent serialized writes, rollback isolation, stale refresh/reopening, deletion and account change.');
})().catch(error=>{console.error(error);process.exitCode=1;});

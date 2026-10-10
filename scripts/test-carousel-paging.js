const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const compile=text=>ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const utils={exports:{}};vm.runInNewContext(compile(fs.readFileSync('src/utils/carouselPaging.ts','utf8')),utils);
const {carouselIndex,clampCarouselIndex}=utils.exports;
assert.equal(carouselIndex(-70,300,4),0);assert.equal(carouselIndex(2000,300,4),3);assert.equal(carouselIndex(600,300,4),2);assert.equal(carouselIndex(1200,600,4),2);assert.equal(carouselIndex(2,0,4),0);assert.equal(carouselIndex(NaN,300,4),0);assert.equal(clampCarouselIndex(9,2),1);
const file='src/screens/HubScreen/components/CommunityPostCard.tsx',text=fs.readFileSync(file,'utf8'),source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const jsx=(type,props)=>({type,props});
function flatten(node,result=[]){if(Array.isArray(node))node.forEach(child=>flatten(child,result));else if(node?.props){result.push(node);flatten(node.props.children,result);}return result;}
function harness(name,extra={}){
 const declaration=source.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text===name),slots=[],timers=new Set(),appListeners=new Set();let index=0,effects=[];
 const context={exports:{},...utils.exports,require:()=>({jsx,jsxs:jsx}),useTranslation:()=>({t:key=>key}),reelMediaKey:(key,index)=>index?`${key}:media:${index}`:key,styles:new Proxy({},{get:()=>({})}),inlineStyles:new Proxy({},{get:()=>({})}),StyleSheet:{absoluteFill:{}},
 useState:initial=>{const i=index++;slots[i]??={value:initial};return[slots[i].value,value=>slots[i].value=typeof value==='function'?value(slots[i].value):value];},
 useRef:initial=>{const i=index++;return slots[i]??={current:initial};},
 useEffect:(fn,deps)=>{const i=index++,old=slots[i];if(!old||deps.some((dep,j)=>dep!==old.deps[j]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});},
 setTimeout:fn=>{timers.add(fn);return fn;},clearTimeout:fn=>timers.delete(fn),AppState:{currentState:'active',addEventListener:(_,fn)=>{appListeners.add(fn);return{remove:()=>appListeners.delete(fn)};}},...extra};
 function tags(node){if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&ts.isIdentifier(node.tagName))context[node.tagName.text]??=node.tagName.text;ts.forEachChild(node,tags);}tags(declaration);
 vm.runInNewContext(compile('export '+declaration.getText(source)),context);
 return{render(props){index=0;effects=[];const rows=flatten(context.exports[name](props));effects.forEach(fn=>fn());return rows;},flush(){[...timers].forEach(fn=>{timers.delete(fn);fn();});},app(state){context.AppState.currentState=state;appListeners.forEach(fn=>fn(state));},dispose(){slots.forEach(slot=>slot?.cleanup?.());assert.equal(timers.size,0);assert.equal(appListeners.size,0);}};
}
const items=[{uri:'a',type:'image'},{uri:'b',type:'video'},{uri:'c',type:'image'},{uri:'d',type:'video'}];let opened;
const props={items,feedKey:'repost:123',inlineVideoActive:true,muted:true,onMutedChange:()=>{},onImageTap:()=>{},onVideoPress:key=>opened=key};
const h=harness('PostMediaCarousel');let rows=h.render(props);assert.equal(rows.some(row=>row.type==='GestureScrollView'),false);
rows[0].props.onLayout({nativeEvent:{layout:{width:300}}});rows=h.render(props);let pager=rows.find(row=>row.type==='GestureScrollView');let scrolls=[];pager.props.ref.current={scrollTo:value=>scrolls.push(value)};
assert.equal(pager.props.horizontal,true);assert.equal(pager.props.pagingEnabled,true);assert.equal(pager.props.nestedScrollEnabled,true);assert.equal(pager.props.directionalLockEnabled,true);assert.equal(pager.props.disallowInterruption,false);
const event=x=>({nativeEvent:{contentOffset:{x}}});
pager.props.onScrollBeginDrag();rows=h.render(props);pager=rows.find(row=>row.type==='GestureScrollView');pager.props.onScroll(event(300));rows=h.render(props);
let videos=rows.filter(row=>row.type==='InlineFeedVideo');assert.equal(videos.filter(row=>row.props.active).length,1);assert.equal(videos[0].props.paused,true);videos[0].props.onExpand();assert.equal(opened,undefined);
pager=rows.find(row=>row.type==='GestureScrollView');pager.props.onScrollEndDrag(event(300));h.flush();rows=h.render(props);videos=rows.filter(row=>row.type==='InlineFeedVideo');assert.equal(videos[0].props.active,true);assert.equal(videos[0].props.paused,false);videos[0].props.onExpand();assert.equal(opened,'repost:123:media:1');
rows.find(row=>row.props.accessibilityLabel==='common.next').props.onPress();rows=h.render(props);rows.find(row=>row.props.accessibilityLabel==='common.next').props.onPress();h.flush();rows=h.render(props);assert.equal(rows.find(row=>row.props.accessibilityLabel==='common.next').props.disabled,true);assert.equal(scrolls.at(-1).x,900);
rows[0].props.onLayout({nativeEvent:{layout:{width:600}}});h.render(props);rows=h.render(props);assert.equal(scrolls.at(-1).x,1800);assert.equal(rows.filter(row=>row.type==='InlineFeedVideo')[1].props.active,true);
pager=rows.find(row=>row.type==='GestureScrollView');pager.props.onScrollBeginDrag();pager.props.onScrollEndDrag(event(1250));pager.props.onMomentumScrollBegin();rows=h.render(props);pager=rows.find(row=>row.type==='GestureScrollView');pager.props.onScroll(event(1200));pager.props.onMomentumScrollEnd(event(1200));rows=h.render(props);assert.equal(rows.filter(row=>row.type==='InlineFeedVideo').some(row=>row.props.active),false);
const shortened={...props,items:items.slice(0,2)};h.render(shortened);rows=h.render(shortened);assert.equal(rows.filter(row=>row.type==='InlineFeedVideo')[0].props.active,true);assert.equal(scrolls.at(-1).x,600);
rows=h.render({...shortened,inlineVideoActive:false});assert.equal(rows.filter(row=>row.type==='InlineFeedVideo').some(row=>row.props.active),false);h.dispose();
const single=harness('PostMediaCarousel');let singleRows=single.render({...props,items:[items[0]]});singleRows[0].props.onLayout({nativeEvent:{layout:{width:300}}});singleRows=single.render({...props,items:[items[0]]});assert.equal(singleRows.find(row=>row.type==='GestureScrollView').props.scrollEnabled,false);single.dispose();
const inline=harness('InlineFeedVideo');const inlineRows=inline.render({uri:'v',active:true,paused:true,muted:true,onMutedChange:()=>{},onExpand:()=>{}});assert.equal(inlineRows.find(row=>row.type==='MediaPressable').props.cancelable,true);assert.equal(inlineRows.find(row=>row.type==='InlinePlayer').props.paused,true);inline.dispose();
const player={status:'readyToPlay',playing:false,play(){this.playing=true;},pause(){this.playing=false;}};
const playback=harness('InlinePlayer',{useVideoPlayer:()=>player,useEvent:()=>({status:player.status})});
playback.render({uri:'v',muted:true,paused:false});assert.equal(player.playing,true);playback.render({uri:'v',muted:true,paused:true});assert.equal(player.playing,false);playback.app('active');assert.equal(player.playing,false);playback.render({uri:'v',muted:true,paused:false});assert.equal(player.playing,true);playback.app('background');assert.equal(player.playing,false);playback.dispose();
assert.ok(text.includes('return <View style={styles.card}>'),'Post-wide responder removed');assert.ok(text.includes('<MediaPressable cancelable onPress={onImageTap}'),'Image taps yield to scrolling');
console.log('PASS production carousel: image/video gesture surfaces, nested directional scrolling, slow drag without momentum, momentum settling, rapid buttons, bounds, orientation resnap, item-count clamp, active-page-only playback, drag/background pause, repost fullscreen identity and cleanup. Native physical gestures remain device acceptance.');

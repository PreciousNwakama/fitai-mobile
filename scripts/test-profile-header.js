const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),{createInstance}=require('i18next');
const sourceText=fs.readFileSync('src/screens/CommunityProfileScreen.tsx','utf8');
const source=ts.createSourceFile('profile.tsx',sourceText,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const compile=text=>ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const selected=source.statements.filter(node=>ts.isFunctionDeclaration(node)&&['CommunityProfileScreen','IconButton'].includes(node.name?.text)||ts.isVariableStatement(node)&&node.declarationList.declarations.some(d=>['colors','styles','profileTabs'].includes(d.name.getText(source))));
const component=selected.find(node=>ts.isFunctionDeclaration(node)&&node.name.text==='CommunityProfileScreen');
const stateNames=[];
function stateVariables(node){if(ts.isVariableDeclaration(node)&&ts.isArrayBindingPattern(node.name)&&ts.isCallExpression(node.initializer)&&node.initializer.expression.getText(source)==='useState')stateNames.push(node.name.elements[0].getText(source));ts.forEachChild(node,stateVariables);}stateVariables(component);
const jsx=(type,props)=>({type,props});
function flat(node,result=[]){if(Array.isArray(node))node.forEach(n=>flat(n,result));else if(node?.props){result.push(node);flat(node.props.children,result);}return result;}
const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const fixture={id:owner,name:'A long profile name '.repeat(4),handle:'@long_handle',bio:'An authentic public biography. '.repeat(8),avatar:'photo://actual',coverImage:'photo://preserved-cover',isVerified:true,stats:{followerCount:7,followingCount:4,postCount:19},posts:[{id:'post',body:'Own post'},{id:'repost',originalPostId:'original',body:'Existing repost'}]};
function harness({actor=owner,target=owner,creator=false,width=400,fontScale=1,count=19,canGoBack=true,social}={}){
 let cursor=0;const states=new Map(),navigation=[];
 const fontTokens=Object.fromEntries(['Manrope_400Regular','Manrope_700Bold','Manrope_800ExtraBold','BeVietnamPro_400Regular','BeVietnamPro_700Bold'].map(name=>[name,{}]));
 const profile={...fixture,id:target,isCreator:creator,stats:{...fixture.stats,postCount:count}};
 const animation={delay(){return animation;},duration(){return animation;}};
 const context={...fontTokens,Bookmark:"Bookmark",exports:{},require:()=>({jsx,jsxs:jsx}),StyleSheet:{create:value=>value,absoluteFill:{}},Animated:{View:'AnimatedView'},FadeInUp:animation,
 useNavigation:()=>({canGoBack:()=>canGoBack,goBack:()=>navigation.push(['back']),navigate:(...args)=>navigation.push(args)}),useRoute:()=>({params:creator?{creatorId:target}:{userId:target}}),
 useAuth:()=>({user:{id:actor,user_metadata:{full_name:fixture.name}}}),useTranslation:()=>({t:(key,options)=>key==='profilePolish.posts'?(options.count===1?'Post':'Posts'):key,i18n:{language:'en'}}),useWindowDimensions:()=>({width,fontScale}),useProfile:()=>({profile:{id:actor,fullName:fixture.name,avatarUrl:'photo://actual'}}),useFonts:()=>[true],
 useState(initial){const name=stateNames[cursor++];if(!states.has(name))states.set(name,name==='loadedProfile'?profile:name==='loadedScope'?{owner:actor,target}:name==='loading'?false:initial);return[states.get(name),value=>states.set(name,typeof value==='function'?value(states.get(name)):value)];},
 useRef:initial=>({current:initial}),useEffect(){},useFocusEffect(){},useMemo:fn=>fn(),useCallback:fn=>fn,
 useProfileSocial:()=>social??({ready:true,state:{friendStatus:"none"},follow:{following:false,followers:7},followAction(){},refresh(){}}),isValidProfileId:()=>true,mergePostLikes:(_account,posts)=>posts,subscribePostLikes:()=>()=>{},buildProfileUrl:id=>'https://peefit.com/profile/'+id,supabase:null,Intl};
 function tags(node){if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&ts.isIdentifier(node.tagName))context[node.tagName.text]??=node.tagName.text;ts.forEachChild(node,tags);}selected.forEach(tags);
 vm.runInNewContext(compile(selected.map(node=>node.getText(source)).join('\n')+'\nexports.layout=styles;exports.renderIcon=IconButton;'),context);
 return{render(){cursor=0;return flat(context.exports.CommunityProfileScreen());},navigation,states,styles:context.exports.layout,icon:context.exports.renderIcon};
}
for(const creator of [false,true])for(const self of [false,true])for(const [width,fontScale]of [[400,1],[320,1],[360,1.8]]){
 const h=harness({creator,actor:owner,target:self?owner:other,width,fontScale});let rows=h.render();
 const nav=rows.find(n=>n.props.style===h.styles.navigationRow),scroll=rows.find(n=>n.type==='ScrollView'&&n.props.contentContainerStyle===h.styles.content);
 assert.ok(nav&&scroll);assert.ok(rows.indexOf(nav)<rows.indexOf(scroll));assert.equal(scroll.props.children.filter(Boolean)[0].props.style,h.styles.profileCard,'Identity card starts the scrolling content');
 assert.ok(rows.some(n=>n.type==='ProfileAvatar'&&n.props.uri==='photo://actual'));
 assert.equal(rows.some(n=>n.type==='Image'&&n.props.source?.uri==='photo://preserved-cover'),false);
 assert.equal(rows.some(n=>n.type==='Bell'),false);assert.equal(rows.filter(n=>n.type?.name==='IconButton').length,1);
 const back=rows.find(n=>n.type?.name==='IconButton');h.icon(back.props).props.onPress();assert.equal(h.navigation[0][0],'back');
 assert.ok(rows.some(n=>n.props.children==='Posts'));assert.ok(rows.some(n=>n.props.children==='19'));
 assert.ok(rows.some(n=>n.props.children===fixture.bio));assert.ok(rows.some(n=>n.type==='ProfilePostTile'&&n.props.post.id==='repost'));
 const saved=rows.find(n=>n.props.accessibilityRole==='tab'&&n.props.children?.some?.(child=>child?.props?.children==='savedPosts.title'));
 assert.equal(Boolean(saved),self,'Saved is private to the profile owner');
 if(self){saved.props.onPress();rows=h.render();assert.ok(rows.some(n=>n.type==='SavedPostsCollection'&&n.props.userId===owner&&n.props.layout==='grid'));}
 assert.equal(h.styles.profileCard.marginTop,0);assert.equal(h.styles.avatarWrap.marginTop,0);assert.equal(h.styles.iconButton.height,48);
 if(width<360||fontScale>=1.3)assert.ok(rows.some(n=>Array.isArray(n.props.style)&&n.props.style.includes(h.styles.identityStacked)));
 assert.ok(rows.some(n=>n.type==='ActionButton'&&n.props.title==='community.share'));
 assert.ok(rows.some(n=>n.type==='ActionButton'&&n.props.title===(self?'profile.editProfile':'newFeatures.common.message')));
}
for(const friendStatus of ['none','pending_sent','pending_received','accepted']){
 const actions=[];const social={ready:true,state:{friendStatus},follow:{following:true,followers:8},friendAction:decision=>actions.push(decision),followAction:()=>actions.push('follow'),refresh(){}};
 const h=harness({target:other,social});let rows=h.render();
 const follow=rows.find(n=>n.type==='ActionButton'&&n.props.title==='chatUi.following');assert.equal(follow.props.disabled,false);follow.props.onPress();assert.equal(actions[0],'follow');
 const friend=rows.find(n=>n.type==='ActionButton'&&['profilePolish.addFriend','chatUi.requestSent','socialActions.incoming','socialActions.friends'].includes(n.props.title));assert.equal(Boolean(friend.props.disabled),false);friend.props.onPress();
 if(friendStatus==='none'){assert.equal(actions[1],undefined);assert.equal(actions.length,2);}else{
 rows=h.render();const modal=rows.find(n=>n.type==='Modal'&&n.props.visible===true);assert.ok(modal,'Friend and pending buttons open a status sheet');
 if(friendStatus==='pending_received'){rows.find(n=>n.type==='ActionButton'&&n.props.title==='socialActions.accept').props.onPress();rows.find(n=>n.type==='ActionButton'&&n.props.title==='socialActions.decline').props.onPress();assert.deepEqual(actions.slice(1),['accepted','declined']);}
 if(friendStatus==='accepted'){rows.filter(n=>n.type==='ActionButton'&&n.props.title==='newFeatures.common.message').at(-1).props.onPress();assert.equal(h.navigation.at(-1)[0],'ChatDetail');assert.equal(h.navigation.at(-1)[1].recipientUserId,other);}
 }
}
const unavailable=harness({target:other,social:{ready:false,error:true,refresh(){}}}).render();assert.ok(unavailable.some(n=>n.props.children==='socialActions.failed'));assert.equal(unavailable.find(n=>n.type==='ActionButton'&&n.props.title==='socialActions.loading').props.disabled,true);
const root=harness({canGoBack:false});const back=root.render().find(n=>n.type?.name==='IconButton');root.icon(back.props).props.onPress();assert.equal(root.navigation[0][0],'Community');
assert.ok(harness({count:1}).render().some(n=>n.props.children==='Post'));
const navigation=fs.readFileSync('src/navigation/AppNavigator.tsx','utf8');for(const route of ['UserProfile','CreatorProfile'])assert.ok(navigation.includes(`name="${route}" component={CommunityProfileScreen}`));
assert.ok(!sourceText.includes('profile.coverImage'));assert.ok(!sourceText.includes('useOpenNotifications'));
assert.ok(fs.readFileSync('src/data/communityProfiles.ts','utf8').includes('coverImage'),'Stored cover data is preserved');
(async()=>{
 const expected={en:['Post','Posts','Posts','Posts'],de:['Beitrag','Beiträge','Beiträge','Beiträge'],es:['Publicación','Publicaciones','Publicaciones','Publicaciones'],fr:['Publication','Publications','Publications','Publications'],hi:['पोस्ट','पोस्ट','पोस्ट','पोस्ट'],it:['Pubblicazione','Pubblicazioni','Pubblicazioni','Pubblicazioni'],ko:['게시물','게시물','게시물','게시물'],pl:['Wpis','Wpisy','Wpisów','Wpisy'],ru:['Публикация','Публикации','Публикаций','Публикации'],tr:['Gönderi','Gönderi','Gönderi','Gönderi'],zh:['帖子','帖子','帖子','帖子']};
 for(const [language,labels]of Object.entries(expected)){const instance=createInstance();await instance.init({lng:language,fallbackLng:'en',resources:{[language]:{translation:JSON.parse(fs.readFileSync(`src/data/translations/${language}.json`,'utf8'))}}});for(const [i,count]of [1,2,5,22].entries())assert.equal(instance.t('profilePolish.posts',{count}),labels[i],`${language}:${count}`);}
 console.log('PASS profile header: own/other member/creator routes, compact/large-text structure, banner/bell removal, Back fallback, stored covers, unchanged counts/reposts/actions, Saved privacy and 11-language plural rules.');
})().catch(error=>{console.error(error);process.exitCode=1;});

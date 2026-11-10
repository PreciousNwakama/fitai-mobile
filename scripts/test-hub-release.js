const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function run(code,deps={},extra={}){const exports={};vm.runInNewContext(ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>{if(!(name in deps))throw Error(name);return deps[name];},...extra});return exports;}
const config=run(fs.readFileSync('src/config/hubRelease.ts','utf8'));
const meConfig=run(fs.readFileSync('src/config/meRelease.ts','utf8'));
assert.deepEqual(['feed','chat','channels','live','creators'].filter(config.hubFeatureVisible),['feed','chat','channels']);
assert.deepEqual(['reel','post','story','highlight','live'].filter(config.hubFeatureVisible),['post','story']);
for(const stale of ['live','creators'])assert.equal(config.hubReleaseTab(stale),'feed');
for(const current of ['feed','chat','channels'])assert.equal(config.hubReleaseTab(current),current);
for(const path of ['live-workout/session','/creator/user','creators'])assert.equal(config.deferredHubLink(path),true);
for(const path of ['member/user','channel/channel/post/post','group-invite/token','saved-posts'])assert.equal(config.deferredHubLink(path),false);
const jsx=(type,props)=>({type,props});
const sheet=run(fs.readFileSync('src/screens/HubScreen/components/HubCreateSheet.tsx','utf8'),{'react/jsx-runtime':{jsx,jsxs:jsx},'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:24})},'react-native':Object.fromEntries(['Modal','Pressable','ScrollView','Text','View'].map(k=>[k,k])),'react-i18next':{useTranslation:()=>({t:key=>key})},'lucide-react-native':{Grid3X3:'PostIcon',ImagePlus:'StoryIcon',Radio:'LiveIcon',Search:'SearchIcon',X:'CloseIcon'},'../../../components/ProfileQrActions':{ProfileQrActions:'ProfileQrActions'},'../styles':{colors:{},styles:{}},'../../../config/hubRelease':config});
const choices=[];const tree=sheet.HubCreateSheet({visible:true,onClose:()=>{},onSelect:value=>choices.push(value)});
function walk(node){if(!node)return;if(Array.isArray(node))return node.forEach(walk);if(typeof node==='object'){if(node.props?.accessibilityLabel?.startsWith('Create '))node.props.onPress();walk(node.props?.children);}}
walk(tree);assert.deepEqual(choices,['post','story']);
function find(file,predicate){const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let found;function visit(node){if(predicate(node))found=node;ts.forEachChild(node,visit);}visit(source);assert.ok(found);return {node:found,source};}
(async()=>{
 const creators=find('src/screens/HubScreen/hooks/useHubData.ts',n=>ts.isFunctionDeclaration(n)&&n.name?.text==='loadHubCreators');
 const loader=run(creators.node.getText(creators.source)+'\nexports.load=loadHubCreators;',{}, {hubRelease:config.hubRelease,supabase:{from:()=>{throw Error('Hidden creator query ran');}}});assert.equal((await loader.load()).length,0);
 const live=find('src/screens/HubScreen/index.tsx',n=>ts.isVariableDeclaration(n)&&n.name.getText()==='refreshLiveSessions');
 const callback=live.node.initializer.arguments[0].getText(live.source);
 const liveLoader=run('exports.load='+callback,{}, {hubRelease:config.hubRelease,setLiveLoading:()=>{throw Error('Hidden live loader ran');}});await liveLoader.load();
 const nav=fs.readFileSync('src/navigation/AppNavigator.tsx','utf8');assert.match(nav,/if\(deferredHubLink\(path\)\)return getStateFromPath\("feature-unavailable",options\)/);assert.match(nav,/if\(deferredMeLink\(path\)\)return getStateFromPath\("release-unavailable",options\)/);assert.match(nav,/component=\{hubRelease.live \? LiveWorkoutScreen : DeferredHubFeatureScreen\}/);assert.match(nav,/component=\{meFeatureVisible\("premium"\) \? PricingScreen : DeferredReleaseFeatureScreen\}/);assert.match(nav,/component=\{meFeatureVisible\("bloodPressure"\) \? BloodPressureCameraScreen : DeferredReleaseFeatureScreen\}/);
 const linking=find('src/navigation/AppNavigator.tsx',n=>ts.isPropertyAssignment(n)&&n.name.getText()==='getStateFromPath');
 const resolve=run('exports.resolve='+linking.node.initializer.getText(linking.source),{}, {deferredHubLink:config.deferredHubLink,deferredMeLink:meConfig.deferredMeLink,parseChannelLink:()=>null,getStateFromPath:path=>({path})}).resolve;
 assert.equal(resolve('live-workout/session',{}).path,'feature-unavailable');assert.equal(resolve('creator/user',{}).path,'feature-unavailable');assert.equal(resolve('pricing',{}).path,'release-unavailable');assert.equal(resolve('blood-pressure-camera',{}).path,'release-unavailable');assert.equal(resolve('member/user',{}).path,'member/user');assert.equal(resolve('channel/invalid',{}),undefined);
 assert.equal(meConfig.meFeatureVisible('premium'),false);assert.equal(meConfig.meFeatureVisible('bloodPressure'),false);assert.equal(meConfig.meFeatureVisible('postCreation'),true);assert.equal(meConfig.meFeatureVisible('storyCreation'),true);
 const profile=fs.readFileSync('src/screens/ProfileMoreShellScreen.tsx','utf8');assert.match(profile,/type: "post" \| "story"/);assert.match(profile,/meFeatureVisible\(\"premium\"\)/);assert.match(profile,/meFeatureVisible\(\"bloodPressure\"\)/);assert.doesNotMatch(profile,/Create a reel/);assert.doesNotMatch(profile,/Create a highlight/);
 for(const file of ['src/screens/HubScreen/index.tsx','src/screens/CommunityScreen.tsx']){const source=fs.readFileSync(file,'utf8');assert.match(source,/filter\(tab => hubFeatureVisible\(tab.id\)\)/);assert.match(source,/hubReleaseTab\(current\)/);}
 console.log('PASS release gates: HUB tabs, Me creation choices, hidden Premium/Blood Pressure UI, guarded navigation, and deferred deep links; feature implementations retained.');
})().catch(error=>{console.error(error);process.exitCode=1;});

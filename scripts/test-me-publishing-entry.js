const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript');
function find(file,predicate){const source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let found;function visit(node){if(predicate(node))found=node;ts.forEachChild(node,visit);}visit(source);assert.ok(found);return found.getText(source);}
function execute(source,context){vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);}
const action=find('src/screens/ProfileMoreShellScreen.tsx',node=>ts.isFunctionDeclaration(node)&&node.name?.text==='handleCreateAction');
const destinations=[],scope={exports:{},setCreateSheetOpen:()=>{},navigation:{navigate:(...args)=>destinations.push(args)},hubFeatureVisible:id=>!['live','reel','highlight'].includes(id),hubRelease:{live:false},setMediaComposer:()=>{throw Error('Unfinished composer opened');}};
execute(action+'\nexports.action=handleCreateAction;',scope);
const effect=find('src/screens/HubScreen/index.tsx',node=>ts.isCallExpression(node)&&node.expression.getText()==='useEffect'&&node.arguments[0]?.getText().includes('route.params?.create'));
(async()=>{
 for(const hidden of ['reel','highlight','live'])await scope.exports.action(hidden);assert.equal(destinations.length,0);
 for(const type of ['post','story']){await scope.exports.action(type);assert.equal(destinations.at(-1)[0],'Community');assert.equal(destinations.at(-1)[1].create,type);
  const opened=[],route={params:{create:type}},consumer={route,navigation:{setParams:params=>Object.assign(route.params,params)},setActiveTab:value=>opened.push(value),setComposerOpen:()=>opened.push('post'),setStoryComposerOpen:()=>opened.push('story'),useEffect:fn=>fn()};
  execute(effect,consumer);assert.deepEqual(opened,['feed',type]);assert.equal(route.params.create,undefined);execute(effect,consumer);assert.equal(opened.length,2,'Consumed request does not reopen composer');
 }
 console.log('PASS Me post/story actions route to durable HUB composers and consume the request once; unfinished local publisher is bypassed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

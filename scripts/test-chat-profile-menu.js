const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const file='src/screens/ChatDetailScreen.tsx',source=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const nodes=[];function walk(node){nodes.push(node);ts.forEachChild(node,walk);}walk(source);
function evaluate(expression,context){const exports={};vm.runInNewContext(ts.transpileModule('exports.value=('+expression+');',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,...context});return exports.value;}
const variable=name=>nodes.find(node=>ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&node.name.text===name).initializer.getText(source);
const context={route:{params:{recipientUserId:'stale-route-hint'}},threadMetadata:{scope:'current',recipientId:'actual-peer'},metadataScope:'current'};
assert.equal(evaluate(variable('recipientUserId'),context),'actual-peer','Verified thread peer takes priority over route hints');
assert.equal(evaluate(variable('recipientUserId'),{...context,metadataScope:'other-account'}),'stale-route-hint','Old account metadata is not reused');
assert.equal(evaluate(variable('recipientDisplayName'),{isGroup:false,recipient:{name:'Verified name'},route:{params:{recipientName:'Outdated name'}}}),'Verified name');
assert.equal(evaluate(variable('recipient'),{loadedRecipient:{scope:'old-account',value:{name:'Private old identity'}},recipientIdentityScope:'new-account',fallbackRecipient:{name:'Current hint'}}).name,'Current hint');
const menu=nodes.find(node=>ts.isJsxElement(node)&&node.openingElement.tagName.getText(source)==='Pressable'&&node.openingElement.attributes.getText(source).includes('styles.threadMenuItem'));
const handler=menu.openingElement.attributes.properties.find(attr=>attr.name?.text==='onPress').initializer.expression;
let open=true,groups=0;const navigations=[];const actions={isGroup:false,recipientUserId:'actual-peer',setMenuOpen:value=>open=value,showGroupMembers:()=>groups++,navigation:{navigate:(route,params)=>navigations.push([route,params.userId])}};
evaluate(handler.getText(source),actions)();assert.equal(open,false);assert.deepEqual(navigations,[['UserProfile','actual-peer']]);
evaluate(handler.getText(source),{...actions,isGroup:true})();assert.equal(groups,1);assert.equal(navigations.length,1,'Group action stays Group Info');
const outside=nodes.find(node=>ts.isJsxSelfClosingElement(node)&&node.tagName.getText(source)==='Pressable'&&node.attributes.getText(source).includes('StyleSheet.absoluteFill')&&node.attributes.getText(source).includes('setMenuOpen(false)'));
open=true;evaluate(outside.attributes.properties.find(attr=>attr.name?.text==='onPress').initializer.expression.getText(source),actions)();assert.equal(open,false);
const back=nodes.find(node=>ts.isCallExpression(node)&&node.expression.getText(source)==='BackHandler.addEventListener');let removed=false;
const listener=evaluate(back.arguments[1].getText(source),actions);open=true;assert.equal(listener(),true);assert.equal(open,false);
for(const lang of ['en','de','es','fr','hi','it','ko','pl','ru','tr','zh']){const copy=JSON.parse(fs.readFileSync(`src/data/translations/${lang}.json`,'utf8')).chatUi;assert.ok(copy.viewProfile);if(lang==='en')assert.equal(copy.viewProfile,'View user profile');}
console.log('PASS private chat profile menu: verified peer/name, account-scoped identity, correct profile route, group preservation, outside/Back dismissal and 11-language wording.');

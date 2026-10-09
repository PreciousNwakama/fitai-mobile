const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const jsx=(type,props)=>({type,props}),state=[['nutrition','recipes'],false,null],refs=[];
let stateIndex=0,refIndex=0,dialog,account='owner',calls=0,resolve,reject;
const dependencies={
 'react/jsx-runtime':{jsx,jsxs:jsx},
 'react':{useCallback:fn=>fn,useState:initial=>{const i=stateIndex++;if(!(i in state))state[i]=initial;return[state[i],value=>state[i]=typeof value==='function'?value(state[i]):value];},useRef:initial=>{const i=refIndex++;return refs[i]??(refs[i]={current:initial});}},
 '@react-navigation/native':{useFocusEffect:()=>{},useNavigation:()=>({goBack:()=>{}})},
 'react-native':{Alert:{alert:(...args)=>dialog=args},...Object.fromEntries(['ActivityIndicator','Pressable','Text','View'].map(type=>[type,type]))},
 'react-i18next':{useTranslation:()=>({})},'lucide-react-native':{ChevronLeft:'ChevronLeft'},
 '../components/AppScreen':{AppScreen:'AppScreen'},'../data/auth':{useAuth:()=>({user:{id:account}})},
 '../services/PostInteractionService':{loadCategoryInterests:async()=>[],removeCategoryInterest:()=>{calls++;return new Promise((yes,no)=>{resolve=yes;reject=no;});}},
 '../utils/chatLocalization':{chatT:key=>key},'../utils/feedExplanation':{interestCategoryLabel:key=>key}
};
const exported={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/screens/ManageInterestsScreen.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports:exported,require:name=>dependencies[name]});
function render(){stateIndex=refIndex=0;return exported.ManageInterestsScreen();}
function flatten(node,result=[]){if(Array.isArray(node))node.forEach(child=>flatten(child,result));else if(node?.props){result.push(node);flatten(node.props.children,result);}return result;}
function remove(category){const button=flatten(render()).find(node=>node.props.accessibilityLabel===`interestRemove: ${category}`);assert.ok(button);button.props.onPress();}
async function settle(){for(let i=0;i<8;i++)await Promise.resolve();}
(async()=>{
 remove('nutrition');assert.equal(calls,0,'Opening confirmation does not delete');assert.equal(dialog[2][0].style,'cancel');
 remove('nutrition');dialog[2][1].onPress();assert.equal(calls,1);assert.equal(state[0].length,2,'Keep category while server request is pending');reject(Error('offline'));await settle();assert.equal(state[0].length,2);assert.equal(state[1],true);assert.equal(state[2],null);
 remove('nutrition');dialog[2][1].onPress();resolve();await settle();assert.deepEqual(Array.from(state[0]),['recipes']);assert.equal(state[2],null);
 remove('recipes');const oldConfirmation=dialog;account='other';render();oldConfirmation[2][1].onPress();assert.equal(calls,2,'Old account confirmation cannot act after account switch');assert.deepEqual(Array.from(state[0]),['recipes']);
 console.log('PASS production interests screen: confirmation before deletion, pending/failure retention, successful removal, released state and account-switch guard.');
})().catch(error=>{console.error(error);process.exitCode=1;});

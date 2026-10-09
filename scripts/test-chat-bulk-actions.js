const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const exported={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/chatBulkActions.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:exported,Date,Number});
const {canRecallMessage,applyBulkMessageAction}=exported;
(async()=>{
 const now=Date.now(), own={id:'own',senderId:'me',createdAt:new Date(now-1000).toISOString()},peer={...own,id:'peer',senderId:'them'},old={...own,id:'old',createdAt:new Date(now-121000).toISOString()};
 assert.equal(canRecallMessage(own,'me',now),true);for(const row of [peer,old,{...own,recalled:true},{...own,delivery:'pending'},{...own,createdAt:'invalid'},{...own,createdAt:new Date(now+1000).toISOString()}])assert.equal(canRecallMessage(row,'me',now),false);
 const confirmed=[],calls=[];const deps={active:()=>true,confirmed:(id,action)=>confirmed.push([id,action]),remove:async id=>{calls.push(id);if(id==='failure')throw Error('offline');},recall:async id=>{calls.push(id);if(id==='failure')throw Error('offline');return id!=='expired-at-server';}};
 let result=await applyBulkMessageAction('recall',[own,peer,old,{...own,id:'expired-at-server'},{...own,id:'failure'}],'me',deps);
 assert.deepEqual(Array.from(result.succeeded),['own']);assert.deepEqual(Array.from(result.failed),['failure']);assert.deepEqual(Array.from(result.ineligible),['peer','old','expired-at-server']);assert.ok(!calls.includes('peer'));
 calls.length=0;result=await applyBulkMessageAction('delete',[own,peer,{...own,id:'failure'}],'me',deps);assert.deepEqual(Array.from(result.succeeded),['own','peer']);assert.deepEqual(Array.from(result.failed),['failure']);
 let active=true;calls.length=0;await applyBulkMessageAction('delete',[own,peer],'me',{...deps,active:()=>active,remove:async id=>{calls.push(id);active=false;}});assert.deepEqual(calls,['own'],'Changing account/thread stops subsequent mutations');
 const source=fs.readFileSync('src/screens/ChatDetailScreen.tsx','utf8');assert.ok(source.includes('deleteSelectedConfirm'));assert.ok(source.includes('recallSelectedConfirm'));assert.ok(source.includes('ids.filter(id=>!result.succeeded.includes(id))'),'Unresolved selection survives partial success');
 console.log('Bulk Chat actions passed: ownership, expiry, repeated recall, mixed selection, server eligibility, partial errors, scope cancellation, confirmation and retained selection.');
})().catch(error=>{console.error(error);process.exitCode=1;});

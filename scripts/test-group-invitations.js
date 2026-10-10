const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(file,deps={}){const mod={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{module:mod,exports:mod.exports,require:n=>deps[n],URL,Map,Promise});return mod.exports;}
const links=load('src/utils/groupInviteLink.ts');const token='00000000-0000-4000-8000-000000000001',user='00000000-0000-4000-8000-000000000002',thread='00000000-0000-4000-8000-000000000003';
assert.equal(links.parseGroupInviteLink(links.buildGroupInviteLink(token)),token);
assert.equal(links.parseGroupInviteLink(`https://peefit.com/group-invite/${token}`),token);
for(const url of [`https://peefit.com.evil/group-invite/${token}`,`peefit://group-invite/${token}?evil=1`,`peefit://group-invite/${token}/other`,`peefit://profile/${token}`,`https://evil@peefit.com/group-invite/${token}`,`http://peefit.com/group-invite/${token}`])assert.equal(links.parseGroupInviteLink(url),null);
const storage=new Map(),calls=[];let actor=user,sequence=10,failRecipient=true;
const service=load('src/services/GroupInvitationService.ts',{
 '@react-native-async-storage/async-storage':{getItem:async k=>storage.get(k)||null,setItem:async(k,v)=>storage.set(k,v),removeItem:async k=>storage.delete(k)},
 '../utils/groupInviteLink':links,'./GroupManagementService':{listenGroupRevocation:()=>()=>{},revokeLocalGroup:async()=>{}},
 './MessagingService':{isUuid:v=>typeof v==='string'&&/^[\da-f-]{36}$/i.test(v),createMessageId:()=>`00000000-0000-4000-8000-${String(sequence++).padStart(12,'0')}`,searchChatDirectory:async()=>[]},
 '../lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async(name,args)=>{calls.push({name,args});if(name==='preview_group_invitation')return{data:{threadId:thread,isMember:true}};if(name==='join_group_invitation')return{data:{status:'joined',threadId:thread}};if(args.recipient===token&&failRecipient)return{error:{code:'NETWORK'}};return{data:{status:'sent'}};}}}
});
(async()=>{
 await service.joinGroupInvitation(token,user);await service.joinGroupInvitation(token,user);const joins=calls.filter(c=>c.name==='join_group_invitation');assert.equal(joins[0].args.request_id,joins[1].args.request_id,'Lost acknowledgment reuses request ID');
 let batch=service.createGroupInviteBatch(user,thread,[{id:token,name:'A'},{id:thread,name:'B'},{id:token,name:'A'}]);assert.equal(batch.jobs.length,2);
 batch=await service.runGroupInviteBatch(batch,()=>{});assert.equal(batch.jobs[0].status,'failed');assert.equal(batch.jobs[1].status,'sent');const id=batch.jobs[0].id;const before=calls.length;failRecipient=false;
 batch=await service.runGroupInviteBatch(await service.loadGroupInviteBatch(user,thread),()=>{});assert.equal(calls.length,before+1);assert.equal(calls.at(-1).args.request_id,id,'Retry only failed recipient with stable ID');
 actor=token;await assert.rejects(service.runGroupInviteBatch(batch,()=>{}));actor=user;
 const old=await service.savePendingGroupInvitation(token);const fresh=await service.savePendingGroupInvitation(thread);await service.clearPendingGroupInvitation(old.id);assert.equal((await service.readPendingGroupInvitation()).id,fresh.id);await service.clearPendingGroupInvitation(fresh.id);assert.equal(await service.readPendingGroupInvitation(),null);
 const scanner=fs.readFileSync('src/screens/ProfileScannerScreen.tsx','utf8');assert.ok(scanner.includes('parseGroupInviteLink')&&scanner.includes('parseProfileLink'));
 console.log('PASS group invitations: safe link parsing, stable join IDs, persisted partial delivery retry, session isolation, sign-in handoff race and preserved profile scanner.');
})().catch(error=>{console.error(error);process.exitCode=1;});

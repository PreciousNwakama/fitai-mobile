const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
async function fixture(allowed,type='message'){
  let handler,pushes=0,rpcs=0;const writes=[];
  const tables={notifications:[{id:'notice',user_id:'actor',type,title:'New message',message:'Notification'}],notification_delivery_queue:[{id:'queue',notification_id:'notice',attempts:0}],notification_push_tokens:[{token:'ExponentPushToken[fixture]'}]};
  const admin={rpc:async()=>{rpcs++;return{data:allowed,error:null};},from:table=>{const query={select:()=>query,eq:()=>query,in:()=>query,lt:()=>query,order:()=>query,limit:()=>query,update:value=>{writes.push({table,value});return query;},delete:()=>query,maybeSingle:async()=>({data:{id:'queue'}}),then:(resolve,reject)=>Promise.resolve({data:tables[table],error:null}).then(resolve,reject)};return query;}};
  const auth={auth:{getUser:async()=>({data:{user:{id:'actor'}},error:null})}};let client=0;
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('supabase/functions/send-push-notifications/index.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:{},require:name=>name.includes('supabase-js')?{createClient:()=>client++%2?admin:auth}:{},Deno:{env:{get:key=>({SUPABASE_URL:'https://fixture.invalid',SUPABASE_ANON_KEY:'fixture',SERVICE_ROLE_KEY:'fixture'})[key]},serve:fn=>{handler=fn;}},Response,fetch:async()=>{pushes++;return{ok:true,json:async()=>({data:[{status:'ok',id:'ticket'}]})};}});
  const response=await handler({method:'POST',headers:{get:()=> 'Bearer fixture'}});assert.equal(response.status,200);return{pushes,rpcs,writes};
}
(async()=>{
  const muted=await fixture(false);assert.equal(muted.pushes,0);assert.equal(muted.rpcs,1);assert.ok(muted.writes.some(write=>write.value.status==='sent'),'Muted queued event is consumed without push');
  const allowed=await fixture(true);assert.equal(allowed.pushes,1);assert.equal(allowed.rpcs,1);
  const unrelated=await fixture(false,'follow');assert.equal(unrelated.pushes,1);assert.equal(unrelated.rpcs,0,'Group mute does not suppress unrelated alerts');
  const staleInvite=await fixture(false,'group_invite');assert.equal(staleInvite.pushes,0);assert.equal(staleInvite.rpcs,1);
  const currentInvite=await fixture(true,'group_invite');assert.equal(currentInvite.pushes,1);assert.equal(currentInvite.rpcs,1);
  console.log('PASS push dispatch: current message mute is checked before claim/send; muted events never call Expo; unmuted and unrelated events retain delivery.');
})().catch(error=>{console.error(error);process.exitCode=1;});

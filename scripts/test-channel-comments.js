const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript');
function load(file,deps){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require:name=>{assert.ok(name in deps,name);return deps[name];}});return exports;}
const deletion=load('src/utils/commentDeletion.ts',{});let actor='owner',counter=0,lostAdd=false,failDelete=false,pages=0,gate,release;
const rows=new Map(),likes=new Set(),addIds=[],likeWrites=[];
const client={rpc:async(name,args)=>{
 if(name==='get_channel_comment_page'){pages++;const items=[...rows.values()];const result={data:{items:items.slice(0,30),next:items.length>30?{time:items[29].created_at,id:items[29].id}:null}};if(gate)await gate;return result;}
 assert.equal(name,'channel_comment_action');assert.equal(args.post,'post');const id=args.target;
 if(args.action==='add'){addIds.push(id);if(!rows.has(id))rows.set(id,{id,post_id:'post',user_id:actor,author_name:'Name',text:args.body,created_at:new Date(1700000000000+counter*1000).toISOString(),parent_comment_id:args.parent});if(lostAdd){lostAdd=false;return{error:Error('lost response')};}}
 if(args.action==='edit')rows.get(id).text=args.body;
 if(args.action==='pin')rows.get(id).pinned=args.desired;
 if(args.action==='like'){likeWrites.push(args.desired);if(args.desired)likes.add(id);else likes.delete(id);}
 if(args.action==='delete'){if(failDelete)return{error:Error('offline')};for(const [key,row]of rows)if(key===id||row.parent_comment_id===id)rows.delete(key);return{data:{deleted:id}};}
 const row=rows.get(id);if(!row)return{error:Error('missing')};return{data:{...row,liked:likes.has(id),likes:Number(likes.has(id))}};
}};
const {ChannelCommentThread}=load('src/services/ChannelCommentsService.ts',{'./ChannelEngagementService':{channelClient:async owner=>{if(owner!==actor)throw Error('account changed');return client;}},'./MessagingService':{createMessageId:()=>`id-${++counter}`},'../utils/commentDeletion':deletion});
const flush=async()=>{for(let i=0;i<50;i++)await Promise.resolve();};
(async()=>{const thread=new ChannelCommentThread('owner','post');await thread.load();assert.equal(thread.state.items.length,0);
 lostAdd=true;await assert.rejects(thread.add('🔥'));const root=await thread.add('🔥');assert.equal(addIds[0],addIds[1]);assert.equal(rows.size,1);
 const reply=await thread.add('Reply',root.id);assert.equal(reply.parentCommentId,root.id);assert.equal(thread.state.items.length,2);
 await thread.edit(reply.id,'Edited reply');assert.equal(thread.state.items.find(c=>c.id===reply.id).text,'Edited reply');
 await Promise.all([thread.like(root.id,true),thread.like(root.id,false),thread.like(root.id,true)]);assert.deepEqual(likeWrites,[true,false,true]);assert.equal(thread.state.items.find(c=>c.id===root.id).likes,1);
 await thread.pin(root.id,true);assert.equal(thread.state.items.find(c=>c.id===root.id).pinned,true);
 failDelete=true;const failure=thread.remove(root.id);assert.equal(thread.state.items.length,0);await assert.rejects(failure);assert.equal(thread.state.items.length,2);failDelete=false;
 gate=new Promise(r=>release=r);const reading=thread.load();await flush();await thread.remove(root.id);assert.equal(rows.size,0);release();gate=undefined;await reading;await flush();assert.equal(thread.state.items.length,0,'Late page cannot resurrect confirmed cascade');
 const again=await thread.add('New root');await thread.changed(again.id,true);assert.equal(thread.state.items.length,0);
 actor='other';await assert.rejects(thread.add('wrong account'));assert.equal(rows.size,1);thread.stop();await assert.rejects(thread.edit(again.id,'stale'));
 console.log('PASS channel comment controller: emoji lost-ack stable ID, replies/edit/pin, serialized desired likes, optimistic cascade/rollback, stale-page tombstones, realtime delete and account/unmount guards.');
})().catch(e=>{console.error(e);process.exitCode=1;});

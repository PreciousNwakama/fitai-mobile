const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(path,deps={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,require:n=>deps[n]});return module.exports;}
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',hub='00000000-0000-4000-8000-000000000003';
let lostLike=false,lostSave=false,storedSaves=new Set();
let actor=a,gate,release,fail=false,lostComment=false,writes=[],likes=new Set(),comments=new Map(),bookmarks=[],channelVisible=true;
const channelPost={id:'channel-post',channel_id:'channel',author_id:b,content:'Channel caption',media_urls:['storage://channel-media/photo.jpg','storage://channel-media/video.mp4']};
const client={auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async(name,args)=>name==='get_channel_post_state'?{data:{liked:likes.has(args.target),likes:likes.has(args.target)?1:0,saved:false,comments:comments.size,canManage:false,canReact:true,canComment:true,canSave:true}}:{data:[{full_name:'Actual author'}]},storage:{from:()=>({createSignedUrl:async path=>({data:{signedUrl:'signed:'+path}})})},from(table){
 let op='select',payload,filters=[],size=100;
 const q={select:()=>q,eq:(k,v)=>{filters.push([k,v]);return q;},in:(k,v)=>{filters.push([k,v]);return q;},order:()=>q,limit:v=>{size=v;return q;},or:()=>q,maybeSingle:()=>q,
 upsert:v=>{op='upsert';payload=v;return q;},delete:()=>{op='delete';return q;},update:v=>{op='update';payload=v;return q;},then:async resolve=>{
  if(op==='select'){
   if(table==='user_saves')return resolve({data:bookmarks.slice(0,size)});
   if(table==='channel_posts')return resolve({data:filters.some(([k,v])=>k==='id'&&!Array.isArray(v))?channelPost:channelVisible?[channelPost]:[]});
   if(table==='community_posts')return resolve({data:filters.some(([k,v])=>k==='id'&&!Array.isArray(v))?{id:hub}:[{id:hub,user_id:b,content:'Hub caption',media_urls:[]}]});
   if(table==='channel_post_comments')return resolve({data:comments.get(filters.find(([k])=>k==='id')?.[1])??null});
  }
  writes.push({table,op,payload});if(gate)await gate;if(fail)return resolve({error:Error('offline')});
  if(table==='channel_post_likes'){const id=payload?.post_id??filters.find(([k])=>k==='post_id')?.[1];if(op==='upsert')likes.add(id);else likes.delete(id);if(lostLike){lostLike=false;return resolve({error:Error('lost acknowledgement')});}}
  if(table==='user_saves'){const id=payload?.content_id??filters.find(([k])=>k==='content_id')?.[1];if(op==='upsert')storedSaves.add(id);else storedSaves.delete(id);if(lostSave){lostSave=false;return resolve({error:Error('lost acknowledgement')});}}
  if(table==='channel_post_comments'){comments.set(payload.id,{...payload});if(lostComment){lostComment=false;return resolve({error:Error('lost acknowledgement')});}}
  resolve({});
 }};return q;
}};
const utilities=load('src/utils/commentLikes.ts');
const engagement=load('src/services/ChannelEngagementService.ts',{'../lib/supabase':{supabase:client},'../utils/commentLikes':utilities});
const saves=load('src/services/SavedPostService.ts',{'../lib/supabase':{supabase:client},'../data/community':{getCommunityMediaSignedUrl:async path=>'signed:'+path},'../utils/communityPostMedia':load('src/utils/communityPostMedia.ts')});
const flush=async()=>{for(let i=0;i<50;i++)await Promise.resolve();};
(async()=>{
 gate=new Promise(r=>release=r);let failures=0;
 engagement.requestChannelLike(a,{id:'A',liked:false,likes:0},true,()=>failures++);await flush();assert.equal(engagement.mergeChannelLike(a,{id:'A',liked:false,likes:0}).likes,1);
 engagement.requestChannelLike(a,{id:'A',liked:false,likes:0},false,()=>failures++);engagement.requestChannelLike(a,{id:'B',liked:false,likes:0},true,()=>failures++);await flush();assert.equal(writes.length,2,'Different posts write independently');
 const stale=await engagement.readChannelPostState(a,'A');assert.equal(engagement.mergeChannelLike(a,{id:'A',...stale}).liked,false,'Older response cannot revert latest intent');release();await flush();gate=null;assert.equal(likes.has('A'),false);assert.equal(likes.has('B'),true);
 fail=true;engagement.requestChannelLike(a,{id:'B',liked:true,likes:1},false,()=>failures++);await flush();assert.equal(failures,1);assert.equal(engagement.mergeChannelLike(a,{id:'B',liked:true,likes:1}).liked,true);fail=false;
 gate=new Promise(r=>release=r);lostLike=true;engagement.requestChannelLike(a,{id:'C',liked:false,likes:0},true,()=>failures++);await flush();engagement.requestChannelLike(a,{id:'C',liked:false,likes:0},false,()=>failures++);release();await flush();gate=null;assert.equal(likes.has('C'),false,'Latest unlike must reconcile an uncertain older write');
 lostComment=true;await assert.rejects(engagement.addPersistedChannelComment(a,'channel-post',hub,'Message'));await engagement.addPersistedChannelComment(a,'channel-post',hub,'Message');assert.equal(comments.size,1,'Lost acknowledgment cannot duplicate comments');
 writes=[];gate=new Promise(r=>release=r);const save=saves.setSavedPost(a,'channel-post',true,false,'channel_post');await flush();assert.equal(saves.savedPostState(a,'channel-post',false,'channel_post'),true);assert.equal(saves.savedPostState(a,'channel-post',false),false,'HUB/channel intents are namespaced');const remove=saves.setSavedPost(a,'channel-post',false,true,'channel_post');release();await Promise.all([save,remove]);gate=null;assert.deepEqual(writes.map(row=>row.op),['upsert','delete']);assert.equal(writes[0].payload.content_type,'channel_post');
 gate=new Promise(r=>release=r);lostSave=true;const uncertainSave=saves.setSavedPost(a,'channel-post',true,false,'channel_post');await flush();const latestRemove=saves.setSavedPost(a,'channel-post',false,true,'channel_post');release();await Promise.all([uncertainSave,latestRemove]);gate=null;assert.equal(storedSaves.has('channel-post'),false,'Latest removal must reconcile an uncertain older save');
 bookmarks=[{id:a,content_type:'channel_post',content_id:'channel-post',saved_at:'2026-10-12T01:00:00'},{id:b,content_type:'post',content_id:hub,saved_at:'2026-10-12T00:00:00'}];
 const page=await saves.loadSavedPosts(a);assert.equal(page.items[0].kind,'channel_post');assert.equal(page.items[0].channelId,'channel');assert.equal(page.items[0].post.mediaItems.length,2);assert.equal(page.items[0].post.mediaItems[1].type,'video');assert.equal(page.items[1].post.body,'Hub caption');channelVisible=false;const restricted=await saves.loadSavedPosts(a);assert.equal(restricted.items[0].post,null);assert.equal(restricted.items[1].post.body,'Hub caption');
 actor=b;const previous=writes.length;await assert.rejects(engagement.readChannelPostState(a,'A'));await assert.rejects(saves.setSavedPost(a,'channel-post',true,false,'channel_post'));assert.equal(writes.length,previous);
 console.log('PASS production channel engagement: independent serialized likes, stale reads, rollback, idempotent comments, typed private Saved collection/media and account guards.');
})().catch(error=>{console.error(error);process.exitCode=1;});

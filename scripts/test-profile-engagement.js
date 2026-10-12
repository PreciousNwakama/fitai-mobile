const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(file,deps={}){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,require:name=>deps[name],__DEV__:false,process:{env:{}}});return module.exports;}
const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002';
let actor=a,fail=false,held,release,writes=[],likes=new Set();
const client={auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async(name,args)=>({data:args.post_ids.map(id=>({id,liked:likes.has(id),likes:likes.has(id)?1:0}))}),from(){let op,post;const q={upsert:row=>{op=true;post=row.post_id;return q;},delete:()=>{op=false;return q;},eq:(key,value)=>{if(key==='post_id')post=value;return q;},then:async resolve=>{writes.push([post,op]);if(held)await held;if(fail)resolve({error:Error('offline')});else{if(op)likes.add(post);else likes.delete(post);resolve({});}}};return q;}};
const utilities=load('src/utils/commentLikes.ts');const service=load('src/services/PostLikeService.ts',{'../lib/supabase':{supabase:client},'../utils/commentLikes':utilities});
const flush=async()=>{for(let i=0;i<25;i++)await Promise.resolve();};
(async()=>{
 held=new Promise(r=>release=r);let failures=0;
 service.requestPostLike(a,{id:'P',liked:false,likes:0},true,()=>failures++);await flush();
 assert.equal(service.mergePostLikes(a,[{id:'P',liked:false,likes:0}])[0].likes,1);
 service.requestPostLike(a,{id:'P'},false,()=>failures++);service.requestPostLike(a,{id:'Q'},true,()=>failures++);await flush();assert.equal(writes.length,2,'Independent posts write concurrently');
 release();await flush();held=null;assert.equal(likes.has('P'),false);assert.equal(likes.has('Q'),true);assert.equal(writes.filter(([id])=>id==='P').length,2);
 fail=true;service.requestPostLike(a,{id:'Q',liked:true,likes:1},false,()=>failures++);await flush();assert.equal(service.mergePostLikes(a,[{id:'Q',liked:true,likes:1}])[0].liked,true);assert.equal(failures,1);fail=false;
 const persisted=await service.readPostLikes(a,['P','Q']);assert.equal(persisted.get('Q').likes,1);actor=b;await assert.rejects(service.readPostLikes(a,['Q']));actor=a;
 const pageRows=Array.from({length:21},(_,i)=>({id:`post-${i}`,entry_key:`post:${i}`,event_at:'2026-10-12T00:00:00.123456Z',created_at:'2026-10-12',user_id:a,content:'__peefit_body_v2__\nCaption',media_urls:['storage://community-media/a.jpg','storage://community-media/b.mp4'],is_repost:i===0}));let request;
 const pageClient={auth:client.auth,rpc:async(name,args)=>{if(name==='get_profile_post_page'){request=args;return{data:{items:pageRows,total:63}};}return{data:[{full_name:'Author'}]};},from:()=>{const q={select:()=>q,eq:()=>q,in:()=>q,then:resolve=>resolve({data:[]})};return q;}};
 const profiles=load('src/data/communityProfiles.ts',{'../lib/supabase':{supabase:pageClient},'../data/community':{getCommunityMediaSignedUrl:async path=>'signed:'+path},'../services/PostLikeService':{readPostLikes:async()=>new Map()},'../utils/communityPostMedia':load('src/utils/communityPostMedia.ts')});
 const first=await profiles.loadProfilePostPage(a);assert.equal(first.posts.length,20);assert.equal(first.total,63);assert.equal(first.posts[0].originalPostId,'post-0');assert.equal(first.posts[0].mediaItems.length,2);assert.equal(first.posts[0].mediaItems[1].type,'video');assert.equal(first.next.time,'2026-10-12T00:00:00.123456Z');await profiles.loadProfilePostPage(a,first.next);assert.equal(request.before_key,'post:19');
 console.log('PASS profile engagement: immediate independent serialized likes, unlike rollback, persistence/account checks, bounded profile page mapping, full ordered media and cursor precision.');
})().catch(error=>{console.error(error);process.exitCode=1;});

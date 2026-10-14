const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const a='00000000-0000-4000-8000-000000000001', b='00000000-0000-4000-8000-000000000002', p='00000000-0000-4000-8000-000000000003', missing='00000000-0000-4000-8000-000000000004';
let actor=a, fail=false, gate, release, writes=[], authorFail=false, mediaFail=false, localMedia=false, hubReadFail=false;
let bookmarks=[];
const client={auth:{getUser:async()=>({data:{user:{id:actor}}})},rpc:async()=>({data:[{full_name:'Fixture author'}],error:authorFail?{code:'PGRST001'}:null}),from(table){
  let op='select',payload,filters=[];
  const q={select:()=>q,eq:(...args)=>{filters.push(args);return q;},in:()=>q,order:()=>q,limit:()=>q,or:()=>q,maybeSingle:()=>q,
    upsert:v=>{op='save';payload=v;return q;},delete:()=>{op='remove';return q;},then:async resolve=>{
      if(op!=='select'){writes.push(op);if(gate)await gate;resolve({error:fail?new Error('offline'):null});return;}
      if(table==='user_saves')resolve({data:filters.some(([k])=>k==='content_id')?bookmarks.find(row=>row.content_id===filters.find(([k])=>k==='content_id')[1])??null:bookmarks,error:null});
      else if(table==='channel_posts')resolve({data:[{id:'channel-post',channel_id:'channel',author_id:b,content:'Channel caption',media_urls:[]}],error:null});
      else if(hubReadFail)resolve({data:null,error:{code:'42501'}});
      else if(filters.some(([k])=>k==='id'))resolve({data:{id:p},error:null});
      else resolve({data:[{id:p,user_id:b,content:'__peefit_body_v2__\nCaption',media_urls:localMedia?['file:///private-original.jpg']:['storage://community-media/first.jpg','storage://community-media/second.mp4','storage://community-media/third.jpg']}],error:null});
    }};return q;
}};
const mediaModule={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/communityPostMedia.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:mediaModule,exports:mediaModule.exports});
const moduleFixture={exports:{}};
const diagnostics=[];
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/services/SavedPostService.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:moduleFixture,exports:moduleFixture.exports,console:{warn:(...args)=>diagnostics.push(args)},require:name=>({'../lib/supabase':{supabase:client},'../data/community':{getCommunityMediaSignedUrl:async path=>{if(mediaFail)throw {code:'STORAGE_ERROR',message:'private-token-and-caption'};return 'signed:'+path;}},'../utils/communityPostMedia':mediaModule.exports}[name])});
const service=moduleFixture.exports;
(async()=>{
  gate=new Promise(r=>release=r);
  const first=service.setSavedPost(a,p,true,false);
  await new Promise(r=>setTimeout(r,0));
  const second=service.setSavedPost(a,p,false,true);
  assert.equal(service.savedPostState(a,p,true),false);
  release();await Promise.all([first,second]);gate=null;
  assert.equal(writes.join(','),'save,remove','Latest intent survives an in-flight save');
  writes=[];fail=true;await assert.rejects(service.setSavedPost(a,p,true,false));assert.equal(service.savedPostState(a,p,false),false);fail=false;
  actor=b;writes=[];await assert.rejects(service.setSavedPost(a,p,true,false));assert.equal(writes.length,0);actor=a;
  bookmarks=[{id:a,content_id:p,saved_at:'2026-10-12T01:00:00Z'},{id:b,content_id:missing,saved_at:'2026-10-12T00:00:00Z'}];
  const page=await service.loadSavedPosts(a,undefined,1);assert.equal(page.items.length,1);assert.ok(page.next);assert.equal(page.items[0].post.body,'Caption');assert.equal(page.items[0].post.mediaItems.length,3);assert.equal(page.items[0].post.mediaItems[1].type,'video');assert.equal(page.items[0].post.mediaItems[0].uri,'signed:first.jpg');
  const all=await service.loadSavedPosts(a);assert.equal(all.items[1].post,null,'Unavailable bookmarks remain removable without content');
  assert.equal(all.items[1].status,'unavailable');
  bookmarks.push({id:p,content_type:'channel_post',content_id:'channel-post',saved_at:'2026-10-11T00:00:00Z'});
  localMedia=true;const legacy=await service.loadSavedPosts(a);assert.equal(legacy.items[0].post.body,'Caption');assert.equal(legacy.items[0].mediaStatus,'unavailable');assert.equal(legacy.items[0].post.mediaItems.length,0);assert.equal(legacy.items[2].post.body,'Channel caption');localMedia=false;
  mediaFail=true;const partial=await service.loadSavedPosts(a);assert.equal(partial.items[0].mediaStatus,'temporary');assert.equal(partial.items[0].post.body,'Caption');assert.equal(partial.items[2].status,'ready');mediaFail=false;
  const repaired=await service.reloadSavedPost(a,p);assert.equal(repaired.post.mediaItems.length,3);assert.equal(repaired.mediaStatus,undefined);
  assert.equal(await service.reloadSavedPost(a,'no-bookmark'),null);
  authorFail=true;const author=await service.loadSavedPosts(a);assert.equal(author.items[0].authorRetry,true);assert.equal(author.items[0].post.body,'Caption');authorFail=false;
  hubReadFail=true;const split=await service.loadSavedPosts(a);assert.equal(split.items[0].status,'temporary');assert.equal(split.items[0].post,null);assert.equal(split.items[2].status,'ready');hubReadFail=false;
  assert.ok(!JSON.stringify(diagnostics).includes('private-token-and-caption'),'Safe diagnostic contains codes only');
  actor=b;await assert.rejects(service.loadSavedPosts(a));
  console.log('PASS saved posts: rapid intent, failure recovery, account guards, pagination, full ordered media, legacy local media, per-item retry, author fallback, mixed-kind read isolation and safe diagnostics.');
})().catch(error=>{console.error(error);process.exitCode=1;});

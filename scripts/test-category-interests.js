const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function load(file, deps) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, require: name => { if (!(name in deps)) throw Error(name); return deps[name]; }, process: { env: {} }, __DEV__: false });
  return exports;
}
const owner = 'owner', other = 'other'; let active = owner, failure = false, lastWrite;
const posts = [
  ['nutrition-source','trainer','nutrition',1], ['nutrition-next','trainer','nutrition',4],
  ['recipe-source','chef','recipes',2], ['general-fresh','member','general',5], ['nutrition-hidden','hidden-author','nutrition',3]
].map(([id,user_id,category,time]) => ({ id,user_id,category,content:id,media_urls:[],created_at:`2026-10-09T10:0${time}:00Z` }));
let feedback = [
  {user_id:owner,post_id:'nutrition-source',author_id:'trainer',category:'nutrition',signal:'interested'},
  {user_id:owner,post_id:'nutrition-hidden',author_id:'hidden-author',category:'nutrition',signal:'not_interested'},
  {user_id:owner,post_id:'recipe-source',author_id:'chef',category:'recipes',signal:'interested'},
  {user_id:other,post_id:'nutrition-source',author_id:'trainer',category:'nutrition',signal:'interested'}
];
const client = {
  auth:{getUser:async()=>({data:{user:{id:active}}})},
  rpc:async(name,args)=>({data:[{id:args.profile_id,full_name:args.profile_id}]}),
  from:table=>{
    let filters=[],mode='read',write;
    const query={ select:()=>query,order:()=>query,or:()=>query,
      eq:(key,value)=>{filters.push(row=>row[key]===value);return query;},in:(key,values)=>{filters.push(row=>values.includes(row[key]));return query;},
      delete:()=>{mode='delete';return query;},upsert:value=>{mode='write';write=value;return query;},
      single:async()=>{const result=execute();return {...result,data:result.data[0]};},
      then:(yes,no)=>Promise.resolve(execute()).then(yes,no)
    };
    function execute(){
      if(failure)return {error:Error('offline'),data:null};
      const rows=table==='community_posts'?posts:table==='community_post_feedback'?feedback:[];
      const selected=rows.filter(row=>filters.every(test=>test(row)));
      if(mode==='delete'){feedback=feedback.filter(row=>!selected.includes(row));return {data:[]};}
      if(mode==='write'){lastWrite=write;feedback=feedback.filter(row=>!(row.user_id===write.user_id&&row.post_id===write.post_id));feedback.push(write);return {data:[]};}
      return {data:selected};
    }return query;
  }
};
const service=load('src/services/PostInteractionService.ts',{'../lib/supabase':{supabase:client}});
const community=load('src/data/community.ts',{'../services/PostLikeService':{readPostLikes:async()=>new Map()},'../services/StoryBatchService':{},
  '../lib/supabase':{supabase:client},'@react-native-async-storage/async-storage':{},'expo-file-system/legacy':{},
  '../utils/communityPostMedia':load('src/utils/communityPostMedia.ts',{}),'../utils/postMedia':load('src/utils/postMedia.ts',{}),
  '../services/CommunityUploadService':{},'../services/VideoPreparationService':{},'../services/LocationSharingService':{isSharedLocation:()=>false},'../utils/requestError':load('src/utils/requestError.ts',{})
});
(async()=>{
  await service.setPostFeedback(owner,'nutrition-source','interested');assert.equal(lastWrite.category,'nutrition');assert.equal(lastWrite.author_id,'trainer');
  assert.deepEqual(Array.from(await service.loadCategoryInterests(owner)),['recipes','nutrition']);
  let feed=await community.loadCommunityPosts();
  assert.ok(feed.findIndex(p=>p.id==='nutrition-next')<feed.findIndex(p=>p.id==='general-fresh'));
  assert.equal(feed.find(p=>p.id==='nutrition-next').visibilitySource,'category');assert.ok(!feed.some(p=>p.id==='nutrition-hidden'));
  const before=JSON.stringify(feedback);active=other;await assert.rejects(service.removeCategoryInterest(owner,'nutrition'));assert.equal(JSON.stringify(feedback),before);active=owner;
  failure=true;await assert.rejects(service.removeCategoryInterest(owner,'nutrition'));assert.equal(JSON.stringify(feedback),before);failure=false;
  await service.removeCategoryInterest(owner,'nutrition');
  assert.deepEqual(Array.from(await service.loadCategoryInterests(owner)),['recipes']);
  assert.ok(feedback.some(row=>row.user_id===owner&&row.signal==='not_interested'));assert.ok(feedback.some(row=>row.user_id===other&&row.category==='nutrition'));
  feed=await community.loadCommunityPosts();assert.ok(feed.findIndex(p=>p.id==='nutrition-next')>feed.findIndex(p=>p.id==='general-fresh'));assert.equal(feed.find(p=>p.id==='nutrition-next').visibilitySource,'community');assert.ok(!feed.some(p=>p.id==='nutrition-hidden'));
  const explain=load('src/utils/feedExplanation.ts',{'../i18n':{t:key=>key},'./chatLocalization':{chatT:(key,args)=>({key,args})}});
  const post={author:'Trainer',category:'Nutrition'};
  for(const [source,key]of [['following','feedWhyFollow'],['friend','feedWhyFriend'],['category','feedWhyCategory'],['repost','feedWhyRepost'],['author_interest','feedWhyAuthor'],['community','feedWhyCommunity']])assert.equal(explain.feedExplanation({...post,visibilitySource:source},'General').key,key);
  assert.equal(explain.feedExplanation({...post,feedback:'interested'},'General').key,'feedWhyInterested');assert.equal(explain.feedExplanation(post,'Nutrition').key,'feedWhyFilter');assert.equal(explain.feedExplanation({...post,visibilitySource:'category'},'General').args.category,'community.nutrition');
  console.log('PASS category interests: actual post category/author, account guard, failed deletion retention, positive-only category removal, unrelated/negative/other-account preservation, production feed ranking refresh, truthful reason variants.');
})().catch(error=>{console.error(error);process.exitCode=1;});

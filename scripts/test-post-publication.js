const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, dependencies = {}, extra = {}) {
  const exported = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports: exported, require: name => { if (!(name in dependencies)) throw Error(name); return dependencies[name]; }, process: { env: {} }, __DEV__: false, ...extra });
  return exported;
}
const media = load('src/utils/communityPostMedia.ts');
const batch = load('src/utils/postMedia.ts');
const errors = load('src/utils/requestError.ts');
let rejection, removed, payload;
const user = { id: '00000000-0000-4000-8000-000000000001', user_metadata: { full_name: 'Correct author' } };
const storage = {
  exists:async()=>({data:false,error:null}), createSignedUrl: async () => ({ error: Error('temporarily unavailable'), data: null }),
  remove: async paths => { removed.push(...paths); return { error: null }; }
};
const client = {
  auth: { getUser: async () => ({ data: { user }, error: null }) },
  storage: { from: () => storage },
  functions: { invoke: async () => ({ error: Error('offline'), data: null }) },
  rpc: async (name, args) => { assert.equal(name, 'publish_community_post'); payload = args.p_post; return rejection ? { error: rejection, data: null } : { error: null, data: 'confirmed-post' }; },
  from: () => ({ select: () => ({ order: async () => ({ error: Error('feed refresh unavailable'), data: null }) }) })
};
const { createCommunityPost } = load('src/data/community.ts', {'../services/PostAttemptService':{retainPostAttempt:async(owner,signature,uris)=>({id:'00000000-0000-4000-8000-000000000099',uris}),finishPostAttempt:async()=>{}},'../services/PostLikeService':{readPostLikes:async()=>new Map()},
  '../utils/communityPostMedia': media, '../utils/postMedia': batch,
  '@react-native-async-storage/async-storage': {}, 'expo-file-system/legacy': {},
  '../services/StoryBatchService':{},'../lib/supabase': { supabase: client },
  '../services/CommunityUploadService': { validateCommunityFile: async () => {}, uploadCommunityFile: async () => {} },
  '../services/VideoPreparationService': {preparePostVideo:async uri=>({uri,temporary:false})},
  '../utils/requestError': errors, '../services/LocationSharingService': { isSharedLocation: value => Boolean(value && typeof value.latitude === 'number' && Number.isFinite(value.latitude) && typeof value.longitude === 'number' && Number.isFinite(value.longitude) && Math.abs(value.latitude)<=90 && Math.abs(value.longitude)<=180) }
});
async function main() {
  const references = ['storage://community-media/owner/1.jpg', 'storage://community-media/owner/2.jpg', 'storage://community-media/owner/3.mp4'];
  const resolved = await media.resolvePostMedia(references, async reference => { if (reference.includes('2.jpg')) throw Error('offline'); return { imageUrl: 'https://signed/' + reference.split('/').pop() }; });
  assert.equal(resolved.length, 3);
  assert.equal(resolved[1].uri, '');
  assert.equal(resolved[1].storagePath, 'owner/2.jpg');
  assert.equal(resolved[2].type, 'video');
  assert.equal(resolved[0].uri, 'https://signed/1.jpg');
  removed = [];
  const input = { authorName: 'Correct author', body: 'Photos attached', audience:{scope:'only_me'}, imageUris: Array.from({ length: 10 }, (_, i) => `file:///photo${i}.jpg`) };
  const posts = await createCommunityPost(input);
  assert.equal(payload.media_urls.length, 10);
  assert.equal(payload.location,null);assert.equal(payload.audience_scope,'only_me');
  assert.equal(posts.length, 1);
  assert.equal(posts[0].id, 'confirmed-post');
  assert.equal(posts[0].authorName, 'Correct author');
  assert.equal(posts[0].publicationRefreshPending, true);
  assert.equal(posts[0].mediaItems.length, 10, 'Signing failures retain all attachment slots');
  assert.ok(posts[0].mediaItems.every(item => item.storagePath && item.uri === ''));
  assert.equal(removed.length, 0, 'Confirmed publication survives feed refresh failure');
  await createCommunityPost({...input,location:{latitude:31.37,longitude:121.05}});assert.equal(payload.location.latitude,31.37);
  const oldPayload=payload;await assert.rejects(createCommunityPost({...input,location:{latitude:91,longitude:121}}),error=>error.code==='POST_LOCATION_INVALID');assert.equal(payload,oldPayload,'Invalid location rejected before publication');
  await assert.rejects(createCommunityPost({...input,location:{latitude:NaN,longitude:121}}),error=>error.code==='POST_LOCATION_INVALID');
  const uiErrors=load('src/utils/postPublicationError.ts',{'./chatLocalization':{chatT:key=>key}});assert.equal(uiErrors.postPublicationErrorMessage({code:'POST_LOCATION_INVALID'}),'postInvalidLocation');assert.equal(uiErrors.postPublicationErrorMessage({code:'23514',message:'raw table constraint name'}),'postPublishRetry');
  rejection = { code: '42501', message: 'permission denied' };
  await assert.rejects(createCommunityPost(input), /permission denied/);
  assert.equal(removed.length, 0, 'Publication rejection retains retryable uploads');
  removed = []; rejection = { message: 'network request failed' };
  await assert.rejects(createCommunityPost(input));
  assert.equal(removed.length, 0, 'Uncertain acknowledgement cannot delete potentially committed media');
  console.log('Post publication regressions passed: attachment retention/order/type, author identity, atomic payload, feed failure, rejection cleanup, uncertain acknowledgement.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });

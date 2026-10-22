const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, deps) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText,
    { exports, require: name => { if (!(name in deps)) throw Error(name); return deps[name]; }, process: { env: {} }, __DEV__: false });
  return exports;
}
const batch = load('src/utils/postMedia.ts', {});
const user = { id: '00000000-0000-4000-8000-000000000001', user_metadata: { full_name: 'Author' } };
let rows = [], uploads = [], removed = [], temporary = [], checked = [], events = [], publishCount = 0, failure, invalid;
const query = table => {
  const result = { data: table === 'community_posts' ? rows : [], error: null };
  const builder = { then: (yes, no) => Promise.resolve(result).then(yes, no) };
  for (const method of ['select', 'order', 'in', 'eq', 'or']) builder[method] = () => builder;
  return builder;
};
const client = {
  auth: { getUser: async () => ({ data: { user } }) }, from: query,
  rpc: async (name, args) => {
    if (name === 'get_public_profile') return { data: [{ id: user.id, full_name: 'Author' }] };
    assert.equal(name, 'publish_community_post'); publishCount++;
    rows = [{ ...args.p_post, id: `post-${publishCount}`, user_id: user.id, created_at: new Date().toISOString() }];
    return { data: rows[0].id };
  },
  functions: { invoke: async () => ({ data: [] }) },
  storage: { from: () => ({ exists:async()=>({data:false,error:null}), createSignedUrl: async path => ({ data: { signedUrl: `https://signed/${path}` } }), remove: async paths => { removed.push(...paths); return {}; } }) }
};
const community = load('src/data/community.ts', {'../services/PostAttemptService':{retainPostAttempt:async(owner,signature,uris)=>({id:'00000000-0000-4000-8000-000000000099',uris}),finishPostAttempt:async()=>{}},'../services/PostLikeService':{readPostLikes:async()=>new Map()},
  '../utils/communityPostMedia': load('src/utils/communityPostMedia.ts', {}), '../utils/postMedia': batch,
  '@react-native-async-storage/async-storage': {}, 'expo-file-system/legacy': { deleteAsync: async uri => temporary.push(uri) },
  '../services/StoryBatchService':{},'../lib/supabase': { supabase: client }, '../utils/requestError': load('src/utils/requestError.ts', {}),
  '../services/LocationSharingService': { isSharedLocation: () => true },
  '../services/CommunityUploadService': {
    validateCommunityFile: async uri => { checked.push(uri); if (uri === invalid) throw Object.assign(Error('missing'), { code: 'MEDIA_PREPARATION_FAILED' }); },
    uploadCommunityFile: async (uri, path, type, progress) => {
      events.push('upload'); assert.equal(checked.length, 4, 'Every attachment is validated before upload');
      if (uri === failure) throw Error('interrupted upload');
      uploads.push({ uri, path, type }); progress(.5); progress(1);
    }
  },
  '../services/VideoPreparationService': { preparePostVideo: async () => { events.push('prepare'); return { uri: 'file:///prepared.mp4', temporary: true }; } }
});
function reset() { rows = []; uploads = []; removed = []; temporary = []; checked = []; events = []; failure = undefined; invalid = undefined; }
(async () => {
  for (const videoFirst of [true, false]) {
    reset();
    const photos = ['file:///a.jpg', 'file:///b.png', 'file:///c.jpg'];
    const input = { authorName: 'Author', body: 'One caption', audience: { scope: 'everyone' }, imageUris: videoFirst ? ['file:///video.mov', ...photos] : [...photos, 'file:///video.mov'], mediaTypes: videoFirst ? ['video', 'image', 'image', 'image'] : ['image', 'image', 'image', 'video'] };
    const original = JSON.stringify(input), before = publishCount;
    invalid = photos[2];
    await assert.rejects(community.createCommunityPost(input), error => error.code === 'MEDIA_PREPARATION_FAILED');
    assert.equal(uploads.length, 0); assert.equal(publishCount, before); assert.deepEqual(temporary, ['file:///prepared.mp4']);
    checked = []; temporary = []; invalid = undefined; failure = photos[1];
    await assert.rejects(community.createCommunityPost(input), /interrupted upload/);
    assert.equal(publishCount, before); assert.equal(removed.length, 0, 'Failed batch retains successful uploads for stable retry');
    assert.deepEqual(temporary, ['file:///prepared.mp4']); assert.equal(JSON.stringify(input), original);
    checked = []; uploads = []; temporary = []; events = []; failure = undefined;
    const posts = await community.createCommunityPost(input);
    assert.equal(publishCount, before + 1, 'Retry publishes only the complete batch');
    assert.equal(rows[0].media_urls.length, 4); assert.equal(rows[0].audience_scope, 'everyone');
    assert.equal(events[0], 'prepare'); assert.equal(posts[0].body, 'One caption');
    const reopened = await community.loadCommunityPosts();
    assert.equal(reopened.length, 1); assert.equal(reopened[0].body, 'One caption');
    assert.deepEqual(Array.from(reopened[0].mediaItems, item => item.type), input.mediaTypes);
    for (let i = 0; i < 4; i++) {
      assert.ok(reopened[0].mediaItems[i].uri, 'Renewed signing yields a viewable URL for every attachment');
      assert.ok(reopened[0].mediaItems[i].storagePath.endsWith(`-${i}.${input.mediaTypes[i] === 'video' ? 'mp4' : photos.includes(input.imageUris[i]) && input.imageUris[i].endsWith('.png') ? 'png' : 'jpg'}`));
    }
    assert.equal(JSON.stringify(input), original);
  }
  assert.deepEqual(Array.from(batch.postMediaTypes(['file:///v.mov', 'file:///a.jpg'], undefined, 'video')), ['video', 'image']);
  reset(); const before = publishCount;
  await assert.rejects(community.createCommunityPost({ authorName: 'Author', body: 'Invalid', imageUris: ['file:///a.jpg'], mediaTypes: [] }), error => error.code === 'MEDIA_PREPARATION_FAILED');
  assert.equal(publishCount, before); assert.equal(uploads.length, 0);
  console.log('PASS mixed-post production pipeline: video-first/image-first, full preflight, upload failure cleanup, retained selection, retry, persisted feed reload, caption/audience and ordered signed media. Storage and native preparation are mocked; device playback remains pending.');
})().catch(error => { console.error(error); process.exitCode = 1; });

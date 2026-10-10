const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exported = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/commentLikes.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: exported });
async function testIntents() {
  const base = [{ id: 'A', liked: false, likes: 0 }, { id: 'B', liked: false, likes: 2 }];
  const calls = []; let errors = 0;
  const intents = new exported.CommentLikeIntents(() => {}, () => errors++);
  const write = (id, liked) => new Promise((resolve, reject) => calls.push({ id, liked, resolve, reject }));
  const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
  intents.request(base[0], true, write); intents.request(base[1], true, write);
  intents.request(base[0], false, write); intents.request(base[0], true, write); intents.request(base[0], false, write);
  assert.equal(calls.length, 2, 'Concurrent comments, serialized writes within one comment');
  let shown = intents.merge(base); assert.equal(shown[0].likes, 0); assert.equal(shown[1].likes, 3);
  calls[0].resolve(); await flush(); assert.equal(calls.length, 3); assert.equal(calls[2].liked, false);
  shown = intents.merge(base); assert.equal(shown[0].liked, false, 'Old success never reverts newer intent');
  calls[1].resolve(); await flush(); calls[2].reject(Error('Offline')); await flush();
  shown = intents.merge(base); assert.equal(shown[0].liked, true); assert.equal(shown[1].liked, true); assert.equal(errors, 1);
  intents.request(shown[0], false, write); intents.request(shown[0], true, write); intents.request(shown[0], false, write);
  calls[3].reject(Error('Old request failed')); await flush(); assert.equal(errors, 1); assert.equal(calls[4].liked, false);
  calls[4].resolve(); await flush(); shown = intents.merge(base); assert.equal(shown[0].liked, false); assert.equal(shown[0].likePending, false);
  assert.equal(intents.merge([{ id: 'B', liked: true, likes: 7 }])[0].likes, 7, 'Fresh counts retain other viewers');
  const deleted = { id: 'C', liked: false, likes: 0 }; intents.request(deleted, true, write); intents.forget('C');
  calls[5].resolve(); await flush(); assert.equal(intents.merge(base).length, 2, 'Deletion never resurrects a row');
  assert.equal(intents.merge(base)[1].liked, true, 'Reopening and stale refresh preserve latest settled intent');
}

const source = fs.readFileSync('src/data/community.ts', 'utf8');
const start = source.indexOf('export async function setCommunityCommentLike');
const end = source.indexOf('export async function editCommunityComment', start);
let rows = new Set(), fail = false;
const client = { from(table) {
  assert.equal(table, 'community_comment_likes');
  return {
    upsert(row, options) {
      assert.equal(options.ignoreDuplicates, true);
      if (!fail) rows.add(row.comment_id + ':' + row.user_id);
      return Promise.resolve({ error: fail ? new Error('Denied') : null });
    },
    delete() {
      const filters = {};
      const query = { eq(key, value) { filters[key] = value; return query; }, then(resolve) {
        if (!fail) rows.delete(filters.comment_id + ':' + filters.user_id);
        return Promise.resolve({ error: fail ? new Error('Denied') : null }).then(resolve);
      } }; return query;
    }
  };
} };
const api = {};
vm.runInNewContext(ts.transpileModule(source.slice(start, end), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: api, supabase: client, getCurrentSupabaseUser: async () => ({ id: 'viewer' }) });
(async () => {
  await testIntents();
  await api.setCommunityCommentLike('A', true);
  await api.setCommunityCommentLike('B', true);
  await api.setCommunityCommentLike('B', true);
  await api.setCommunityCommentLike('A', false);
  assert.equal(rows.size, 1); assert.equal(rows.has('B:viewer'), true);
  rows.add('B:other'); await api.setCommunityCommentLike('B', false);
  assert.equal(rows.has('B:other'), true);
  await assert.rejects(api.setCommunityCommentLike('B', true, 'different-account'), /session changed/);
  fail = true; await assert.rejects(api.setCommunityCommentLike('B', true), /Denied/);
  console.log('PASS immediate latest intent, per-comment serialization, independent comments, stale success/failure, offline rollback/retry, reopening, deletion, idempotent viewer-scoped writes and session ownership.');
})().catch(error => { console.error(error); process.exitCode = 1; });

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exported = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/commentLikes.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: exported });
const intents = new exported.CommentLikeIntents();
const base = [{ id: 'A', liked: false, likes: 0 }, { id: 'B', liked: false, likes: 2 }];
assert.equal(intents.begin(base[0], true), true);
assert.equal(intents.begin(base[0], true), false);
assert.equal(intents.begin(base[1], true), true);
let shown = intents.merge(base);
assert.equal(shown[0].likes, 1); assert.equal(shown[1].likes, 3);
intents.finish('B', false); intents.finish('A', false);
// An old response arriving after both writes must preserve both local intents.
shown = intents.merge(base);
assert.equal(shown[0].liked, true); assert.equal(shown[1].liked, true);
assert.equal(intents.begin(shown[1], true), false); // Double tap never unlikes.
assert.equal(intents.begin(shown[0], false), true);
shown = intents.merge(shown);
assert.equal(shown[0].likes, 0); assert.equal(shown[1].likes, 3);
intents.finish('A', true);
assert.equal(intents.merge(base.filter(c => c.id !== 'A'))[0].liked, true);
assert.equal(intents.merge([{ id: 'B', liked: true, likes: 7 }])[0].likes, 7);
assert.equal(intents.begin(shown[1], false), true);
intents.finish('B', true, true);
assert.equal(intents.merge(base)[1].liked, true); // Only failed target rolls back.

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
  await api.setCommunityCommentLike('A', true);
  await api.setCommunityCommentLike('B', true);
  await api.setCommunityCommentLike('B', true);
  await api.setCommunityCommentLike('A', false);
  assert.equal(rows.size, 1); assert.equal(rows.has('B:viewer'), true);
  rows.add('B:other'); await api.setCommunityCommentLike('B', false);
  assert.equal(rows.has('B:other'), true);
  fail = true; await assert.rejects(api.setCommunityCommentLike('B', true), /Denied/);
  console.log('PASS comment-like isolation, stale refresh, double-tap, rollback, idempotent writes and viewer-scoped deletion');
})().catch(error => { console.error(error); process.exitCode = 1; });

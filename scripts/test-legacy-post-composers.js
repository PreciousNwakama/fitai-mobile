const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
function extract(file, name) {
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let found;
  function visit(node) { if (ts.isFunctionDeclaration(node) && node.name?.text === name) found = node; ts.forEachChild(node, visit); }
  visit(source); assert.ok(found, name); return { source, node: found, text: found.getText(source) };
}
function compile(text, context) {
  context.exports = {};
  vm.runInNewContext(ts.transpileModule('export ' + text, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText, context);
  return context.exports;
}
const media = [{ uri: 'file:///v.mov', type: 'video' }, ...['a', 'b', 'c'].map(name => ({ uri: `file:///${name}.jpg`, type: 'image' }))];
const jsx = (type, props) => ({ type, props });
function flatten(node, result = []) { if (Array.isArray(node)) node.forEach(child => flatten(child, result)); else if (node?.props) { result.push(node); flatten(node.props.children, result); } return result; }
(async () => {
  const { node, text } = extract('src/screens/CommunityScreen.tsx', 'CreatePostModal');
  const state = ['Title', 'Caption', ['Motivation'], media, false, { scope: 'friends' }, false], refs = [];
  let cursor = 0, refCursor = 0, alert, calls = 0, submitted, fail = true, closed = 0;
  const publication = { status: null, cancel: () => {}, start: () => ({ onMediaProgress: () => {}, onPreparationProgress: () => {} }), finish: () => {} };
  const context = { require: () => ({ jsx, jsxs: jsx }), useTranslation: () => ({ t: key => key }), useProfile: () => ({ profile: { id: 'owner' } }), usePrivacySettings: () => ({ settings: { defaultPostAudience: { scope: 'friends' } } }), usePostPublicationProgress: () => publication,
    useState: initial => { const i = cursor++; if (!(i in state)) state[i] = initial; return [state[i], value => state[i] = typeof value === 'function' ? value(state[i]) : value]; },
    useRef: initial => { const i = refCursor++; return refs[i] ?? (refs[i] = { current: initial }); }, MAX_POST_MEDIA: 10,
    postCategories: [], postIdeas: [], categoryKeys: {}, Alert: { alert: (...args) => alert = args }, chatT: key => key, postPublicationErrorMessage: () => 'postPublishRetry', styles: new Proxy({}, { get: () => ({}) }) };
  function tags(node) { if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ts.isIdentifier(node.tagName)) context[node.tagName.text] = node.tagName.text; ts.forEachChild(node, tags); } tags(node);
  const { CreatePostModal } = compile(text, context);
  function render() { cursor = refCursor = 0; return CreatePostModal({ visible: true, authorName: 'Owner', onClose: () => closed++, onCreate: async input => { calls++; submitted = input; if (fail) throw Error('upload failure'); } }); }
  function submit(tree) { return flatten(tree).reverse().find(row => row.type === 'Pressable' && flatten(row).some(child => child.props.children === 'community.post')); }
  const button = submit(render()); assert.ok(button); const failed = button.props.onPress(); button.props.onPress(); await failed;
  assert.equal(calls, 1, 'Rapid repeated press cannot publish twice'); assert.equal(state[3], media); assert.equal(state[1], 'Caption'); assert.equal(state[5].scope, 'friends'); assert.equal(state[4], false); assert.equal(closed, 0); assert.equal(submitted.media, media); assert.deepEqual(alert, ['postPublishTitle', 'postPublishRetry']);
  fail = false; await submit(render()).props.onPress(); assert.equal(calls, 2); assert.equal(state[3].length, 0); assert.equal(state[1], '');
  const secondary = extract('src/screens/SecondaryFeatureScreens.tsx', 'handleCreatePost');
  const secondaryContext = { draftTitle: 'Title', draftBody: 'Caption', draftCategory: 'Nutrition', draftMedia: media, authorName: 'Owner', postSubmitLock: { current: false }, postPublication: publication, supabase: true, user: { id: 'owner' }, chatT: key => key, postPublicationErrorMessage: () => 'postPublishRetry', Alert: context.Alert, shuffleCommunityPosts: posts => posts, createCommunityPost: async input => { submitted = input; throw Error('upload failure'); },
    setFeedStatus: () => {}, setPosts: () => {}, setDraftTitle: () => { throw Error('Draft discarded'); }, setDraftBody: () => { throw Error('Draft discarded'); }, setDraftMedia: () => { throw Error('Selection discarded'); }, setComposerOpen: () => { throw Error('Composer closed'); }, setComposerExpanded: () => {}, setSelectedCategory: () => {} };
  await compile(secondary.text, secondaryContext).handleCreatePost();
  assert.deepEqual(Array.from(submitted.imageUris), media.map(item => item.uri)); assert.deepEqual(Array.from(submitted.mediaTypes), media.map(item => item.type)); assert.equal(secondaryContext.postSubmitLock.current, false);
  console.log('PASS production legacy composers: mixed selection/order, duplicate-submit guard, localized failure, draft/audience retention, unlock and successful retry reset.');
})().catch(error => { console.error(error); process.exitCode = 1; });

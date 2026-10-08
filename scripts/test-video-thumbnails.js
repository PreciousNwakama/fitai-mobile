const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const effects = [], generated = [], updates = [];
const dependencies = {
  react: { useState: initial => [typeof initial === 'function' ? initial() : initial, value => updates.push(value)], useEffect: effect => effects.push(effect) },
  'react/jsx-runtime': { jsx: () => null, jsxs: () => null },
  'react-native': { StyleSheet: { create: value => value, absoluteFill: {} } },
  'expo-image': { Image: () => null },
  'lucide-react-native': { Play: () => null },
  'expo-video': { createVideoPlayer: uri => {
    generated.push(uri);
    if (uri === 'broken') throw Error('native construction failed');
    return { generateThumbnailsAsync: async () => [{ uri }], release: () => { if (uri === 'release-error') throw Error('already released'); } };
  } }
};
const exported = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/components/VideoThumbnailPreview.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports: exported, require: name => dependencies[name] });
async function render(uri) {
  exported.VideoThumbnailPreview({ uri });
  effects.splice(0).forEach(effect => effect());
  await new Promise(setImmediate);
}
async function main() {
  await render('broken');
  await render('release-error');
  await render('working');
  assert.ok(updates.some(value => value?.uri === 'working'), 'A native failure must not block later video previews');
  await render('working');
  assert.equal(generated.filter(uri => uri === 'working').length, 1, 'Cached preview is reused');
  await render('');
  assert.equal(generated.includes(''), false, 'Missing media cannot construct a native player');
  console.log('Thumbnail tests passed: construction failure, release failure, queue recovery, caching, empty source.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });

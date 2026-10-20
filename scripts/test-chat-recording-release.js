const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const compile = source => ts.transpileModule(source, {compilerOptions: {
  module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  jsx: ts.JsxEmit.ReactJSX
}}).outputText;
function load(file, dependencies) {
  const exports = {};
  vm.runInNewContext(compile(fs.readFileSync(file, 'utf8')), {
    exports, require(name) {
      assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
      return dependencies[name];
    }
  });
  return exports;
}
const {chatRelease} = load('src/config/chatRelease.ts', {});
assert.equal(chatRelease.voiceRecording, false);
assert.ok(Object.isFrozen(chatRelease));
let recorderMounts = 0, playbackMounts = 0;
const native = {
  NativeVoiceComposer() { recorderMounts++; throw Error('Recorder must not initialize'); },
  NativeVoicePlayer(props) { playbackMounts++; return {kind: 'playback', uri: props.uri}; }
};
const jsx = (type, props) => typeof type === 'function' ? type(props) : {type, props};
function wrapper(available, release = chatRelease) {
  return load('src/components/chat/ChatVoice.tsx', {
    '../../config/chatRelease': {chatRelease: release},
    'react/jsx-runtime': {jsx, jsxs: jsx},
    expo: {requireOptionalNativeModule: () => available ? {} : null},
    'react-native': {Text: 'Text', Pressable: 'Pressable'},
    'react-i18next': {useTranslation() {}},
    '../../utils/chatLocalization': {chatT: key => key},
    './NativeChatVoice': native
  });
}
for (const available of [true, false]) {
  const voice = wrapper(available);
  assert.equal(voice.ChatVoiceComposer({enabled: true, onSend: async () => {}}), null);
  const player = voice.ChatVoicePlayer({uri: 'file:///existing.m4a'});
  if (available) assert.equal(player.uri, 'file:///existing.m4a');
  else assert.equal(player.props.accessibilityLabel, 'voiceUnavailable');
}
assert.equal(recorderMounts, 0);
assert.equal(playbackMounts, 1, 'Existing audio playback remains available');
const fallback = wrapper(false, {voiceRecording: true});
assert.equal(fallback.ChatVoiceComposer({enabled: true}).props.children, 'voiceUnavailable',
  'Preserved recording implementation still supports old clients when re-enabled');

// Evaluate the production screen branches, including the reserved spacer/overlay.
// A hidden wrapper alone must not leave that layout or mount a recorder in a screen.
for (const file of ['src/screens/ChatDetailScreen.tsx', 'src/screens/CommunityChatScreen.tsx']) {
  const text = fs.readFileSync(file, 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let found = 0;
  function visit(node) {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(source) === 'ChatVoiceComposer') {
      found++;
      let parent = node.parent;
      while (parent && !ts.isConditionalExpression(parent)) parent = parent.parent;
      assert.ok(parent, `${file}: recorder mount needs a release gate`);
      assert.equal(parent.condition.getText(source), 'chatRelease.voiceRecording');
      const context = {exports: {}, chatRelease, require: () => ({jsx, jsxs: jsx})};
      vm.runInNewContext(compile(`exports.render = () => (${parent.getText(source)});`), context);
      assert.equal(context.exports.render(), null, `${file}: no hidden recorder layout`);
      if (file.includes('ChatDetail')) {
        assert.ok(parent.getText(source).includes('width:48,height:48'), 'Spacer stays inside hidden branch');
        assert.ok(parent.getText(source).includes('position:"absolute"'), 'Recording overlay stays inside hidden branch');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.equal(found, 1);
  assert.ok(text.includes('<ChatVoicePlayer'), `${file}: preserve existing audio bubbles`);
}
const detail = fs.readFileSync('src/screens/ChatDetailScreen.tsx', 'utf8');
assert.ok(detail.includes('const voiceActive = chatRelease.voiceRecording && recordingActive;'),
  'Hidden recording cannot expand the composer or disable text/attachment/send controls');
assert.ok(detail.includes('accessibilityLabel={chatT("attachment")}'));
assert.ok(detail.includes('accessibilityLabel={chatT("sendMessage")}'));
assert.ok(fs.readFileSync('src/components/chat/AIChatDrawer.tsx', 'utf8').includes('<Mic'),
  'Coaching voice input is outside the chat recording release switch');
console.log('PASS chat recording release: both screens hide composer/spacer/overlay; no recorder mounts; text/attachments/send, existing audio playback, old-client fallback and coaching input preserved.');

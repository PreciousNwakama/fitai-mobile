const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const compile = source => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const utility = { exports: {} }; vm.runInNewContext(compile(fs.readFileSync('src/utils/storyPlayback.ts', 'utf8')), utility);
const { StoryPhotoClock, storyVideoProgress, storyReleaseAction } = utility.exports;
const clock = new StoryPhotoClock();
assert.equal(clock.update(0, false), 0); assert.equal(clock.update(50000, true), 0);
assert.equal(clock.update(80000, false), .5); assert.equal(clock.update(180000, true), .5);
assert.equal(clock.update(209999, true) < 1, true); assert.equal(clock.update(210000, true), 1);
assert.equal(storyVideoProgress(15, 30), .5); assert.equal(storyVideoProgress(60, 180), 1);
assert.equal(storyVideoProgress(2, 0), 0); assert.equal(storyVideoProgress(NaN, 60), 0);
assert.equal(storyReleaseAction(3000, 0, 0, 90, 100), 'resume');
assert.equal(storyReleaseAction(3000, -80, 0, 90, 100), 'resume');
assert.equal(storyReleaseAction(100, 0, 0, 10, 100), 'previous');
assert.equal(storyReleaseAction(100, 0, 0, 90, 100), 'next');
assert.equal(storyReleaseAction(100, -80, 2, 90, 100), 'next');
assert.equal(storyReleaseAction(100, 80, 2, 90, 100), 'previous');
assert.equal(storyReleaseAction(100, 0, 80, 90, 100), 'resume');

const source = ts.createSourceFile('viewer.tsx', fs.readFileSync('src/screens/HubScreen/components/StoryViewer.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const jsx = (type, props) => ({ type, props });
function flatten(node, rows = []) { if (Array.isArray(node)) node.forEach(child => flatten(child, rows)); else if (node?.props) { rows.push(node); flatten(node.props.children, rows); } return rows; }
function harness(name, additions = {}) {
  const declaration = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name);
  let index = 0, effects = [], now = 0;
  const slots = [], intervals = new Set(), appListeners = new Set();
  const context = { exports: {}, ...utility.exports, require: () => ({ jsx, jsxs: jsx }), performance: { now: () => now },
    useTranslation: () => ({}), useSafeAreaInsets: () => ({ top: 24, bottom: 20 }), chatT: key => key, chatTime: () => '12:00', Date,
    useState: initial => { const i = index++; slots[i] ??= { value: typeof initial === 'function' ? initial() : initial }; return [slots[i].value, value => { slots[i].value = typeof value === 'function' ? value(slots[i].value) : value; }]; },
    useRef: initial => { const i = index++; return slots[i] ??= { current: initial }; },
    useMemo: fn => { const i = index++; return (slots[i] ??= { value: fn() }).value; },
    useEffect: (fn, deps) => { const i = index++, previous = slots[i]; if (!previous || deps.some((dep, j) => dep !== previous.deps[j])) { effects.push(() => { previous?.cleanup?.(); slots[i] = { deps, cleanup: fn() }; }); } },
    setInterval: fn => { intervals.add(fn); return fn; }, clearInterval: fn => intervals.delete(fn),
    AppState: { currentState: 'active', addEventListener: (_, fn) => { appListeners.add(fn); return { remove: () => appListeners.delete(fn) }; } },
    PanResponder: { create: callbacks => ({ panHandlers: callbacks }) }, styles: new Proxy({}, { get: () => ({}) }), ...additions };
  function tags(node) { if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ts.isIdentifier(node.tagName)) context[node.tagName.text] ??= node.tagName.text; ts.forEachChild(node, tags); } tags(declaration);
  vm.runInNewContext(compile('export ' + declaration.getText(source)), context);
  return { render(props) { index = 0; effects = []; const tree = context.exports[name](props); effects.forEach(fn => fn()); return flatten(tree); },
    tick(value) { now = value; intervals.forEach(fn => fn()); }, app(state) { context.AppState.currentState = state; appListeners.forEach(fn => fn(state)); },
    dispose() { slots.forEach(slot => slot?.cleanup?.()); assert.equal(intervals.size, 0); assert.equal(appListeners.size, 0); } };
}
let advanced = 0, previous = 0;
const story = { id: 'photo', uri: 'file:///photo.jpg', mediaType: 'image', createdAt: 0, caption: 'Read me' }, group = { userName: 'Owner', stories: [story, { id: 'next' }] };
const props = { story, group, storyIndex: 0, onNext: () => advanced++, onPrevious: () => previous++ };
const frame = harness('StoryFrame');
let rows = frame.render(props); frame.tick(10000); rows = frame.render(props);
rows.find(row => row.type === 'Image').props.onLoad(); rows = frame.render(props);
frame.tick(40000); rows = frame.render(props); assert.equal(advanced, 0);
let surface = rows.find(row => row.props.onPanResponderGrant);
surface.props.onLayout?.({ nativeEvent: { layout: { width: 100 } } }); surface.props.onPanResponderGrant(); frame.render(props);
frame.tick(140000); assert.equal(advanced, 0);
surface.props.onPanResponderRelease({ nativeEvent: { locationX: 90 } }, { dx: 0, dy: 0 }); frame.render(props); assert.equal(advanced, 0);
frame.tick(150000); frame.app('background'); frame.render(props); frame.tick(250000); assert.equal(advanced, 0);
frame.app('active'); rows = frame.render(props);
rows.find(row => row.props.accessibilityLabel === 'storyPause').props.onPress(); frame.render(props); frame.tick(350000); assert.equal(advanced, 0);
rows = frame.render(props); rows.find(row => row.props.accessibilityLabel === 'storyResume').props.onPress(); frame.render(props);
frame.tick(369999); assert.equal(advanced, 0); frame.tick(370000); assert.equal(advanced, 1); frame.tick(380000); assert.equal(advanced, 1);
assert.equal(previous, 0); frame.dispose();

let recovered = 0;
const recovery = harness('StoryFrame'), recoveryProps = { ...props, onNext: () => recovered++ };
let recoveryRows = recovery.render(recoveryProps); recoveryRows.find(row => row.type === 'Image').props.onLoad(); recovery.render(recoveryProps);
recovery.tick(10000); recoveryRows = recovery.render(recoveryProps); recoveryRows.find(row => row.type === 'Image').props.onError(); recovery.render(recoveryProps);
recovery.tick(110000); assert.equal(recovered, 0); recoveryRows = recovery.render(recoveryProps);
recoveryRows.find(row => row.props.accessibilityLabel === 'storyRetry').props.onPress(); recovery.render(recoveryProps); recoveryRows = recovery.render(recoveryProps);
recoveryRows.find(row => row.type === 'Image').props.onLoad(); recovery.render(recoveryProps); recovery.tick(159999); assert.equal(recovered, 0); recovery.tick(160000); assert.equal(recovered, 1); recovery.dispose();

let closed = 0, viewed = [];
const viewer = harness('StoryViewer'), viewerProps = { groups: [{ stories: [{ id: 'a' }, { id: 'b' }] }, { stories: [{ id: 'c' }] }], initialGroupIndex: 0, onClose: () => closed++, onViewed: id => viewed.push(id) };
let frameProps = viewer.render(viewerProps).find(row => row.type === 'StoryFrame').props;
frameProps.onNext(); frameProps.onNext(); frameProps = viewer.render(viewerProps).find(row => row.type === 'StoryFrame').props; assert.equal(frameProps.story.id, 'b');
frameProps.onNext(); frameProps = viewer.render(viewerProps).find(row => row.type === 'StoryFrame').props; assert.equal(frameProps.story.id, 'c');
frameProps.onPrevious(); frameProps = viewer.render(viewerProps).find(row => row.type === 'StoryFrame').props; assert.equal(frameProps.story.id, 'b');
frameProps.onNext(); frameProps = viewer.render(viewerProps).find(row => row.type === 'StoryFrame').props; frameProps.onNext(); assert.equal(closed, 1); assert.deepEqual(viewed, ['a', 'b', 'c', 'b', 'c']); viewer.dispose();

const listeners = {}, player = { status: 'readyToPlay', playing: false, currentTime: 0, duration: 30, play() { this.playing = true; }, pause() { this.playing = false; } };
let progress = 0, ended = 0, errors = 0;
const video = harness('VideoStoryPlayer', { useVideoPlayer: () => player, useEvent: () => ({ status: player.status }), useEventListener: (_, event, fn) => { listeners[event] = fn; } });
let videoProps = { uri: 'video', paused: false, muted: false, onProgress: value => progress = value, onFinished: () => ended++, onError: () => errors++ };
video.render(videoProps); assert.equal(player.playing, true);
listeners.timeUpdate({ currentTime: 15 }); assert.equal(progress, .5);
video.render({ ...videoProps, paused: true }); assert.equal(player.playing, false); listeners.timeUpdate({ currentTime: 29 }); assert.equal(progress, .5); listeners.playToEnd(); assert.equal(ended, 0);
video.render(videoProps); player.status = 'loading'; video.render(videoProps); assert.equal(player.playing, false); listeners.timeUpdate({ currentTime: 29 }); assert.equal(progress, .5);
player.status = 'readyToPlay'; video.render(videoProps); assert.equal(player.playing, true);
video.app('background'); assert.equal(player.playing, false); video.render({ ...videoProps, paused: true }); video.app('active'); video.render(videoProps);
listeners.timeUpdate({ currentTime: 30 }); assert.equal(progress, 1); assert.equal(ended, 1);
video.render({ ...videoProps, paused: true }); player.currentTime = 30; video.render(videoProps); assert.equal(ended, 2); assert.equal(progress, 1);
player.status = 'error'; video.render(videoProps); assert.equal(errors, 1); assert.equal(player.playing, false); video.dispose();
console.log('PASS story playback: 60-second visible photo timing, loading/hold/manual/background pauses, release without navigation, gesture direction, one completion, playback-position progress, short-video ending, buffering/error pause, accessible controls and cleanup.');

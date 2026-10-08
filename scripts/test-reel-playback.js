const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exported = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/reelPlayback.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exported });
const { ReelCursor, reelMediaKey, ReelPlaybackGate } = exported;
// Android hit testing: decorative overlay containers must not swallow video taps.
const viewer = fs.readFileSync('src/screens/HubScreen/components/VideoFeedViewer.tsx', 'utf8');
for (const container of ['bottomRow', 'details', 'rail']) {
  assert.ok(viewer.includes(`<View pointerEvents="box-none" style={s.${container}}>`), `${container} must pass unused space through to playback`);
}
assert.ok(viewer.includes('onPress={togglePlayback} style={[StyleSheet.absoluteFill, { zIndex: 1 }]} />'), 'Playback target must be a sibling above the native video surface');
assert.ok(viewer.includes('const nextPaused = !userPausedRef.current'), 'Rapid repeat taps must use synchronous intent rather than delayed native playing events');
const gate = new ReelPlaybackGate();
gate.update(true, false, false);
assert.equal(gate.canPlay, true);
// A pending source retry started in the foreground, then the app backgrounded.
gate.update(false, false, false);
assert.equal(gate.canPlay, false, 'Late retry cannot resume background playback');
gate.update(true, false, false);
gate.updateAppActive(false);
assert.equal(gate.canPlay, false, 'Native background event blocks playback before React renders');
gate.update(true, true, false);
assert.equal(gate.canPlay, false, 'Late retry cannot play behind an overlay');
gate.update(true, false, true);
assert.equal(gate.canPlay, false, 'Dragging pauses playback');
gate.update(true, false, false);
assert.equal(gate.canPlay, true, 'Foreground recovery permits playback');
const cursor = new ReelCursor();
assert.equal(reelMediaKey('post', 0), 'post');
assert.equal(reelMediaKey('repost:123', 2), 'repost:123:media:2');
assert.equal(cursor.open(['a', 'b', 'c'], 'b'), 1, 'Open the tapped video');
assert.equal(cursor.finished(1, false, false), 2);
assert.equal(cursor.finished(0, false, false), undefined, 'Inactive video cannot advance');
assert.equal(cursor.finished(1, true, false), undefined, 'Overlay pauses advancement');
assert.equal(cursor.finished(1, false, true), undefined, 'Swipe owns navigation until it settles');
assert.equal(cursor.sync(['new', 'c', 'b', 'a']), 2, 'Refresh/reordering preserves the current reel identity');
assert.equal(cursor.select(3), 3);
assert.equal(cursor.finished(3, false, false), undefined, 'Last reel stays available for replay');
assert.equal(cursor.sync(['new', 'c', 'b']), 2, 'Deleted active item clamps to a remaining page');
assert.equal(cursor.select(-1), 2);
assert.equal(cursor.select(99), 2);
assert.equal(cursor.open(['a', 'b'], 'a'), 0, 'Reopening starts with the newly tapped video');
assert.equal(cursor.open([], null), 0);
assert.equal(cursor.finished(0, false, false), undefined);
assert.equal(cursor.open(['a', 'b'], 'missing'), 0);
console.log('Reel tests passed: tapped selection, carousel/repost keys, advance, overlay/swipe guards, refresh stability, deletion, boundaries, reopening.');

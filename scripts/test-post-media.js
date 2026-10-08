const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const exported = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/utils/postMedia.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exported });
const { MAX_POST_MEDIA, uploadPostMediaBatch } = exported;
const turn = () => new Promise(setImmediate);
async function main() {
  assert.equal(MAX_POST_MEDIA, 10);
  let active = 0, peak = 0;
  const progress = [];
  const items = Array.from({ length: 10 }, (_, i) => String(i));
  const result = await uploadPostMediaBatch(items, async (uri, index) => {
    active++; peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, (10 - index) % 3));
    active--;
    return uri;
  }, () => assert.fail('Successful uploads must not be deleted'), (done, total) => progress.push([done, total]));
  assert.deepEqual(Array.from(result), items, 'Completion order must not reorder the carousel');
  assert.equal(peak, 3);
  assert.deepEqual(progress.map(([done]) => done), Array.from({ length: 11 }, (_, i) => i));
  assert.ok(progress.every(([, total]) => total === 10));
  let started = 0;
  await assert.rejects(uploadPostMediaBatch([...items, '11'], async () => started++, async () => {}), /10/);
  assert.equal(started, 0, 'Oversized requests fail before starting uploads');
  const resolves = [];
  let cleanup;
  const failed = uploadPostMediaBatch(items, async (uri, index) => {
    if (index === 0) throw Error('network failure');
    await new Promise(resolve => resolves.push(resolve));
    return uri;
  }, async uploaded => { cleanup = Array.from(uploaded); });
  const rejection = assert.rejects(failed, /network failure/);
  await turn();
  assert.equal(cleanup, undefined, 'Cleanup waits for other active uploads');
  assert.equal(resolves.length, 2, 'Failure stops scheduling more files');
  resolves.forEach(resolve => resolve());
  await rejection;
  assert.deepEqual(cleanup.sort(), ['1', '2'], 'Late successful uploads are included in cleanup');
  console.log('Post media tests passed: ten files, bounded concurrency, stable order, progress, oversized rejection, failure cleanup.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });

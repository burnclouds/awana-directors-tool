// Recovery journals, orphans, published commits and cleanup in temporary copies.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { makeDeployTransactionFixture, candidateParent, leftovers, active, appIn } = require('./lib/make-deploy-transaction-fixture');
const { run, read, write, release, sum, clean, fault, outputUnchanged, changedCopy, recoveryBeforeBuild } = makeDeployTransactionFixture();
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}

test('orphan pre-swap candidates are cleaned without changing the build', () => {
  const tmp = changedCopy(), control = changedCopy();
  const orphan = fs.mkdtempSync(path.join(candidateParent(tmp), 'candidate.live.'));
  write(orphan, 'TEST', 'unpublished');
  const result = run(tmp, 'live'), expected = run(control, 'live');
  assert.strictEqual(result.code, 0, result.out);
  assert.strictEqual(expected.code, 0, expected.out);
  assert.match(result.out, /NOTE: recovered or cleaned candidate/);
  assert.strictEqual(sum(tmp), sum(control));
  assert.deepStrictEqual(leftovers(tmp), []);
});

test('invalid and unexpected-target journals refuse recovery without deleting evidence', () => {
  const tmp = changedCopy(), before = sum(tmp);
  const txn = fs.mkdtempSync(path.join(candidateParent(tmp), 'candidate.live.'));
  fs.mkdirSync(path.join(txn, 'old-app'));
  write(txn, 'old-app/TEST', 'backup');
  for (const journal of [
    'garbage',
    ['awana-swap-1', 'normal', 'live', '/unexpected-target', 'dir', 'dir', 'dir', 'file', 'missing', 'missing', '0', '1:1', '1:2', '1:3', '1:4', ''].join('\n'),
  ]) {
    write(txn, 'swap', journal);
    const result = run(tmp, 'live');
    assert.strictEqual(result.code, 1, result.out);
    assert.match(result.out, /STOP: invalid recovery journal/);
    assert.strictEqual(read(txn, 'swap'), journal);
    assert.strictEqual(read(txn, 'old-app/TEST'), 'backup');
    assert.strictEqual(sum(tmp), before);
    assert(!fs.existsSync(path.join(candidateParent(tmp), 'lock')));
  }
});

test('recovery refuses when both app folders are missing and preserves the journal', () => {
  const tmp = changedCopy();
  const shim = fault(tmp, 'mv', appIn + ' hit kill; kill -KILL "$PPID"; exit 3 ;;');
  assert.notStrictEqual(shim.run().code, 0);
  assert.deepStrictEqual(shim.hits(), ['kill']);
  const txn = active(tmp);
  const oldApp = path.join(txn, 'old-app');
  const currentApp = path.join(tmp, 'deploy/app');
  fs.rmSync(oldApp, { recursive: true });
  assert(!fs.existsSync(currentApp));
  const before = sum(tmp);
  const journalPath = path.join(txn, 'swap');
  const journal = fs.readFileSync(journalPath);

  const result = run(tmp, 'live');
  assert.strictEqual(result.code, 1, result.out);
  assert.match(result.out, /STOP: unexpected output state for recovery journal/);
  assert.strictEqual(sum(tmp), before);
  assert.deepStrictEqual(fs.readFileSync(journalPath), journal);
  assert(!fs.existsSync(oldApp));
  assert(!fs.existsSync(currentApp));
  assert.deepStrictEqual(leftovers(tmp), [path.basename(txn)]);
});

test('a published commit with a failed sync remains for the next run to resolve', () => {
  const tmp = changedCopy();
  const shim = fault(tmp, 'sync', `
  '-f -- '*candidate.*)
    if [ "$#" = 3 ] && [ -f "$3/committed" ]; then hit commit; exit 3; fi ;;`);
  const result = shim.run();
  assert.notStrictEqual(result.code, 0);
  assert.match(result.out, /STOP: uncertain commit/);
  assert.doesNotMatch(result.out, /refreshed|^deploy\/app\/sw\.js$/m);
  assert.deepStrictEqual(shim.hits(), ['commit']);
  assert.strictEqual(read(active(tmp), 'committed'), 'committed\n');
  assert.match(release(tmp), /^9\.9\.9a\+/);
  recoveryBeforeBuild(tmp, sum(tmp));
});

test('interrupted committed cleanup keeps the installed output', () => {
  const tmp = changedCopy();
  const shim = fault(tmp, 'mv', `*candidate.*' '*cleanup.*) hit cleanup; real "$@" || exit $?; kill -KILL "$PPID"; exit 0 ;;`);
  assert.notStrictEqual(shim.run().code, 0);
  assert.deepStrictEqual(shim.hits(), ['cleanup']);
  assert(leftovers(tmp).some(name => name.startsWith('cleanup.')));
  assert.match(release(tmp), /^9\.9\.9a\+/);
  const before = sum(tmp);
  write(tmp, 'dev/app/n80-TEST.csv', 'TEST');
  outputUnchanged(tmp, before, run(tmp, 'live'), /STOP: non-code files/);
});

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

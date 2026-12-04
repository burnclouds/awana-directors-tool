// Candidate validation, swap, rollback and recovery in temporary copies.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { makeDeployTransactionFixture, leftovers } =require('./lib/make-deploy-transaction-fixture');
const { deployCopy, run, write, sum, bumpApp, clean, fault, outputUnchanged, changedCopy } = makeDeployTransactionFixture();
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}

for (const [name, plant, diagnostic] of [
  ['stamp failure', tmp => write(tmp, 'dev/tools/stamp-source.sh', 'exit 3\n'), /STOP:.*stamp/],
  ['stray deploy file', tmp => write(tmp, 'deploy/TEST-stray.txt', 'TEST'), /STOP: non-code files/],
  ['secret placeholder', tmp => {
    fs.mkdirSync(path.join(tmp, 'deploy-config'));
    write(tmp, 'deploy-config/drive-config.js', '// client_secret: TEST\n');
  }, /live:.*holds a secret/],
]) {
  test('a late ' + name + ' preserves all deploy output', () => {
    const tmp = deployCopy();
    bumpApp(tmp, '9.9.9a');
    plant(tmp);
    const before = sum(tmp);
    const result = run(tmp, 'live');
    assert.strictEqual(sum(tmp), before, 'deploy/ changed after ' + name);
    assert.notStrictEqual(result.code, 0);
    assert.match(result.out, diagnostic);
    assert.match(result.out, /deploy\/ was not touched/);
    assert.deepStrictEqual(leftovers(tmp), []);
  });
}

test('both channels reject problems in the other channel', () => {
  for (const [channel, other, otherApp] of [
    ['live', 'playtest', 'deploy/playtest/app'],
    ['playtest', 'live', 'deploy/app'],
  ]) {
    const tmp = changedCopy();
    write(tmp, otherApp + '/try/x-TEST.json', '{"fake":false}');
    const before = sum(tmp);
    const result = run(tmp, channel);
    outputUnchanged(tmp, before, result, new RegExp(other + ':.*not marked fake'));
    assert.match(result.out, /deploy\/ was not touched/);
  }
});

test('a missing validator stops the transaction', () => {
  const tmp = changedCopy(), before = sum(tmp);
  fs.unlinkSync(path.join(tmp, 'dev/app/test/deploy-contents.test.js'));
  outputUnchanged(tmp, before, run(tmp, 'live'), /STOP: missing content validator.*deploy\/ was not touched/);
});

test('different devices stop the swap at S0', () => {
  const tmp = changedCopy(), before = sum(tmp);
  const shim = fault(tmp, 'stat', `
  *' -c %d -- '*|'-c %d -- '*)
    hit "$*"
    case "$*" in *candidate.*) echo 1 ;; *) echo 2 ;; esac
    exit 0 ;;`);
  outputUnchanged(tmp, before, shim.run(), /STOP: the candidate is on another filesystem/);
  assert.strictEqual(shim.hits().length, 2);
});

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

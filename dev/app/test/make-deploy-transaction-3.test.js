// Swap renames and TERM handling in temporary copies.
const assert = require('assert');
const { makeDeployTransactionFixture, leftovers, appIn, indexIn } = require('./lib/make-deploy-transaction-fixture');
const { sum, clean, fault, outputUnchanged, changedCopy } = makeDeployTransactionFixture();
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}

const appAside = `*' deploy/app '*'/old-app')`;

for (const [stage, match] of [['S1', appAside], ['S2', appIn], ['S3', indexIn]]) {
  test('a forward rename failure at ' + stage + ' restores deployment', () => {
    const tmp = changedCopy(), before = sum(tmp);
    const shim = fault(tmp, 'mv', match + ' hit forward; exit 3 ;;');
    outputUnchanged(tmp, before, shim.run(), new RegExp('STOP: swap failed at ' + stage));
    assert.deepStrictEqual(shim.hits(), ['forward']);
  });
}

for (const [label, match, operation] of [
  ['TERM before S2', appIn, 'kill -TERM "$PPID"; exit 3'],
  ['TERM after S3', indexIn, 'real "$@" || exit $?; kill -TERM "$PPID"; exit 0'],
]) {
  test(label + ' leaves the previous deployment intact', () => {
    const tmp = changedCopy(), before = sum(tmp);
    const shim = fault(tmp, 'mv', match + ' hit signal; ' + operation + ' ;;');
    const result = shim.run();
    assert.strictEqual(result.code, 143, result.out);
    assert.strictEqual(sum(tmp), before);
    assert.deepStrictEqual(leftovers(tmp), []);
    assert.deepStrictEqual(shim.hits(), ['signal']);
  });
}

test('TERM during validation cleans up without starting a swap', () => {
  const tmp = changedCopy(), before = sum(tmp);
  const shim = fault(tmp, 'node', 'dev/app/test/deploy-contents.test.js) hit validator; kill -TERM "$PPID"; exit 3 ;;');
  const result = shim.run();
  assert.strictEqual(result.code, 143, result.out);
  assert.strictEqual(sum(tmp), before);
  assert.deepStrictEqual(leftovers(tmp), []);
  assert.deepStrictEqual(shim.hits(), ['validator']);
});

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

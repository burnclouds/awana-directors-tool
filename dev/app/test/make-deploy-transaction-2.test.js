// Swap recovery after failed or killed renames in temporary copies.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { makeDeployTransactionFixture, active, appIn, indexIn } = require('./lib/make-deploy-transaction-fixture');
const { run, read, sum, clean, fault, changedCopy, recoveryBeforeBuild } = makeDeployTransactionFixture();
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}

const appBack = `*'/old-app '*'/deploy/app')`;

for (const [label, operation, expected] of [
  ['failed inverse', appIn + ' hit forward; exit 3 ;;\n' + appBack + ' hit inverse; exit 3 ;;', ['forward', 'inverse']],
  ['KILL before S2', appIn + ' hit kill; kill -KILL "$PPID"; exit 3 ;;', ['kill']],
  ['KILL during rollback', indexIn + ' hit forward; exit 3 ;;\n' + appBack + ' hit kill; kill -KILL "$PPID"; exit 3 ;;', ['forward', 'kill']],
]) {
  test(label + ' preserves recovery material and the next invocation restores it', () => {
    const tmp = changedCopy(), before = sum(tmp), oldApp = read(tmp, 'deploy/app/sw.js');
    const shim = fault(tmp, 'mv', operation);
    const result = shim.run();
    assert.notStrictEqual(result.code, 0);
    if (label === 'failed inverse') {
      assert.match(result.out, /STOP: rollback failed at S2/);
      assert.match(result.out, /Restore the old app: mv -T/);
    }
    assert.deepStrictEqual(shim.hits(), expected);
    const txn = active(tmp);
    assert.match(read(txn, 'swap'), /^awana-swap-1\n/);
    assert.strictEqual(read(txn, 'old-app/sw.js'), oldApp);
    assert(!fs.existsSync(path.join(tmp, 'deploy/app')));
    recoveryBeforeBuild(tmp, before);
    if (label === 'failed inverse') {
      const uninterrupted = changedCopy();
      const good = run(uninterrupted, 'live');
      assert.strictEqual(good.code, 0, good.out);
      const recovered = run(tmp, 'live');
      assert.strictEqual(recovered.code, 0, recovered.out);
      assert.strictEqual(sum(tmp), sum(uninterrupted));
    }
  });
}


clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

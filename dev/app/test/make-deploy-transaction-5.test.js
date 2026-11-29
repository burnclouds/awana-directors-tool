// Sync failures, locking and first deployment in temporary copies.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { makeDeployTransactionFixture, candidateParent, leftovers } = require('./lib/make-deploy-transaction-fixture');
const { tmps, deployCopy, run, checkedOutput, read, write, sum, clean, fault, outputUnchanged, changedCopy } = makeDeployTransactionFixture();
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}

for (const [label, cases, diagnostic] of [
  ['before swap', `'-f -- '*candidate.*' /'*) if [ "$#" = 5 ] && [ -f "$3/swap" ]; then hit sync; exit 3; fi ;;`, /STOP: swap failed at S0/],
  ['after moving the old app', `*'-f -- deploy '*candidate.*) hit sync; exit 3 ;;`, /STOP: swap failed at S1/],
]) {
  test('a sync failure ' + label + ' rolls back', () => {
    const tmp = changedCopy(), before = sum(tmp);
    const shim = fault(tmp, 'sync', cases);
    outputUnchanged(tmp, before, shim.run(), diagnostic);
    assert.deepStrictEqual(shim.hits(), ['sync']);
  });
}

test('valid lock identities prevent concurrent builds and stale or unreadable owners are handled safely', () => {
  const tmp = changedCopy(), before = sum(tmp);
  const lock = path.join(candidateParent(tmp), 'lock');
  const boot = fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
  const stat = fs.readFileSync('/proc/self/stat', 'utf8');
  const start = stat.slice(stat.lastIndexOf(') ') + 2).split(' ')[19];
  fs.mkdirSync(lock);
  for (const owner of [undefined, 'malformed\n', `${process.pid} ${start} ${boot}\n`]) {
    if (owner !== undefined) write(lock, 'owner', owner);
    assert.match(run(tmp, 'live').out, /STOP: cannot acquire lock.*inspect its owner/);
    assert(fs.existsSync(lock));
    if (owner !== undefined) assert.strictEqual(read(lock, 'owner'), owner);
    assert.strictEqual(sum(tmp), before);
  }

  write(tmp, 'dev/app/n80-TEST.csv', 'TEST');
  const dead = checkedOutput('sh', ['-c', 'sleep 0 & pid=$!; wait "$pid"; echo "$pid"']).trim();
  for (const [id, ticks] of [[dead, start], [process.pid, Number(start) + 1]]) {
    fs.mkdirSync(lock, { recursive: true });
    write(lock, 'owner', `${id} ${ticks} ${boot}\n`);
    outputUnchanged(tmp, before, run(tmp, 'live'), /STOP: non-code files/);
  }

  fs.mkdirSync(lock);
  write(lock, 'owner', `${dead} ${start} ${boot}\n`);
  const shim = fault(tmp, 'node', 'dev/tools/backlog-html.js*) hit builder; sleep 2 ;;');
  const logs = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-n80-race-'));
  tmps.push(logs);
  checkedOutput('sh', ['-c', 'sh make-deploy.sh live > "$1/a" 2>&1 & a=$!; sh make-deploy.sh live > "$1/b" 2>&1 & b=$!; wait "$a"; wait "$b"; exit 0', 'race', logs],
    { cwd: tmp, env: shim.env });
  const results = [read(logs, 'a'), read(logs, 'b')];
  assert.strictEqual(results.filter(out => /STOP: cannot acquire lock/.test(out)).length, 1);
  assert.strictEqual(results.filter(out => /STOP: non-code files/.test(out)).length, 1);
  assert.deepStrictEqual(shim.hits(), ['builder']);
  assert.strictEqual(sum(tmp), before);
  assert.deepStrictEqual(leftovers(tmp), []);
});

test('playtest can build first and a failed first swap removes newly created parents', () => {
  const tmp = deployCopy();
  fs.rmSync(path.join(tmp, 'deploy'), { recursive: true });
  const shim = fault(tmp, 'mv', `*'/tree/playtest/app deploy/playtest/app') hit first; exit 3 ;;`);
  const failure = shim.run('playtest');
  assert.strictEqual(failure.code, 1, failure.out);
  assert.match(failure.out, /STOP: swap failed at S2/);
  assert.deepStrictEqual(shim.hits(), ['first']);
  assert(!fs.existsSync(path.join(tmp, 'deploy')));
  assert.deepStrictEqual(leftovers(tmp), []);
  const result = run(tmp, 'playtest');
  assert.strictEqual(result.code, 0, result.out);
  assert.deepStrictEqual(fs.readdirSync(path.join(tmp, 'deploy')), ['playtest']);
  assert.deepStrictEqual(fs.readdirSync(path.join(tmp, 'deploy/playtest')).sort(), ['app', 'index.html']);
  assert.match(read(tmp, 'deploy/playtest/app/sw.js'), /awana-playtest-shell-/);
  assert.match(read(tmp, 'deploy/playtest/app/index.html'), /playtest\.js/);
  assert.strictEqual(read(tmp, 'deploy/playtest/app/try/club-TEST.json'), '{"fake":true}');
  assert.deepStrictEqual(leftovers(tmp), []);
});

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

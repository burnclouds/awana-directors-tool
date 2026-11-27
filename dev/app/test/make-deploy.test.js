// make-deploy.sh on a temporary copy of the project: a changed build must carry a new release id (app-version + app-build),
// with privacy checks before writing deploy output.
// Usage: node test/make-deploy.test.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}
const root = path.join(__dirname, '..', '..', '..');
const tmps = [];
// A temp copy of the project that has been deployed once. The first call builds it (about 15 s); later calls clone it.
const gitEnv = { ...process.env };
delete gitEnv.GIT_DIR;
delete gitEnv.GIT_WORK_TREE;
delete gitEnv.AWANA_SCRATCH_TASK;
let template = null;
function deployCopy(parent = os.tmpdir()) {
  if (!template) {
    template = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-md-')); tmps.push(template);
    const sh = c => checkedOutput('/bin/sh', ['-c', c], { cwd: template });
    sh('mkdir -p dev/tools deploy');
    fs.copyFileSync(path.join(root, 'make-deploy.sh'), path.join(template, 'make-deploy.sh'));
    sh('cp -r "' + root + '/dev/app" dev/app && rm -rf dev/app/test');
    fs.mkdirSync(path.join(template, 'dev/app/test'));
    fs.copyFileSync(path.join(root, 'dev/app/test/deploy-contents.test.js'), path.join(template, 'dev/app/test/deploy-contents.test.js'));
    fs.mkdirSync(path.join(template, 'dev/test-data'));
    fs.writeFileSync(path.join(template, 'dev/test-data/club-TEST.json'), '{"fake":true}');
    sh('cp "' + root + '/dev/tools/minify.js" dev/tools/');
    sh('cp "' + root + '/dev/tools/backlog-html.js" dev/tools/');
    sh('cp "' + root + '/BACKLOG.md" "' + root + '/version-history.html" .');
    sh('cp "' + root + '/dev/tools/stamp-source.sh" dev/tools/');      // N9 point 7: the deploy stamps the source commit with this script
    sh('ln -s "' + root + '/node_modules" node_modules');
    const r = run(template, 'live'); assert.strictEqual(r.code, 0, 'first deploy of the copy: ' + r.out.slice(0, 300));
    const playtest = run(template, 'playtest');
    assert.strictEqual(playtest.code, 0, 'first playtest deploy: ' + playtest.out);
    fs.mkdirSync(path.join(template, 'docs'));
    fs.writeFileSync(path.join(template, 'docs/handoff.md'), '# TEST handoff\n');
  }
  const tmp = fs.mkdtempSync(path.join(parent, 'awana-md-')); tmps.push(tmp);
  checkedOutput('cp', ['-a', template + '/.', tmp + '/']);
  return tmp;
}
function run(tmp, ...args) {
  return runWithEnv(tmp, gitEnv, ...args);
}
function runWithEnv(tmp, env, ...args) {
  const result = captureOutput('sh', ['make-deploy.sh', ...args], { cwd: tmp, env });
  return { code: result.status, out: result.stdout + result.stderr };
}
function checkedOutput(command, args, options) {
  const result = captureOutput(command, args, options);
  if (result.status !== 0) {
    throw new Error('Command failed: ' + [command, ...args].join(' ') + '\n' + result.stderr);
  }
  return result.stdout;
}
function captureOutput(command, args, options) {
  const capture = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-md-output-'));
  let stdout, stderr;
  try {
    stdout = fs.openSync(path.join(capture, 'stdout'), 'w');
    stderr = fs.openSync(path.join(capture, 'stderr'), 'w');
    const result = cp.spawnSync(command, args, { ...options, stdio: ['ignore', stdout, stderr] });
    if (result.error) throw result.error;
    return { status: result.status, stdout: read(capture, 'stdout'), stderr: read(capture, 'stderr') };
  } finally {
    if (stdout !== undefined) fs.closeSync(stdout);
    if (stderr !== undefined) fs.closeSync(stderr);
    fs.rmSync(capture, { recursive: true, force: true });
  }
}
const read = (tmp, ...p) => fs.readFileSync(path.join(tmp, ...p), 'utf8');
const write = (tmp, rel, s) => fs.writeFileSync(path.join(tmp, rel), s);
const release = tmp => (read(tmp, 'deploy', 'app', 'sw.js').match(/const RELEASE = '([^']*)'/) || [])[1];
const sum = tmp => checkedOutput('/bin/sh', ['-c', 'find deploy -type f -print0 | sort -z | xargs -0 cat | md5sum; find deploy -type f | sort | md5sum'], { cwd: tmp });
const bumpApp = (tmp, v) => write(tmp, 'dev/app/index.html', read(tmp, 'dev/app/index.html').replace(/(name="app-version" content=")[^"]*/, '$1' + v));
const STOP = /STOP: files changed but app-version and app-build are unchanged/;

test('an unchanged rebuild passes', () => {
  const tmp = deployCopy(), r = run(tmp, 'live'); assert.strictEqual(r.code, 0, r.out.slice(0, 300)); assert(!/STOP/.test(r.out));
});
test('a first deploy (no deploy folder) passes', () => {
  const tmp = deployCopy(); fs.rmSync(path.join(tmp, 'deploy'), { recursive: true, force: true });
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 0, r.out.slice(0, 300)); assert(release(tmp));
  assert.match(read(tmp, 'deploy/app/version-history.html'), /href="backlog.html"/);
  assert.match(read(tmp, 'deploy/app/backlog.html'), /href="version-history.html"/);
  assert.match(read(tmp, 'deploy/app/sw.js'), /"backlog.html"/);
});
test('changing style.css without bumping the release is refused and deploy/ keeps the old file', () => {
  const tmp = deployCopy(), snapshot = sum(tmp), before = read(tmp, 'deploy', 'app', 'style.css');
  write(tmp, 'dev/app/style.css', read(tmp, 'dev/app/style.css') + '\n/* edited */\n');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
  assert.strictEqual(read(tmp, 'deploy', 'app', 'style.css'), before);
});
test('changing style.css and bumping the release passes, and the service worker carries the new release', () => {
  const tmp = deployCopy(), old = release(tmp);
  write(tmp, 'dev/app/style.css', read(tmp, 'dev/app/style.css') + '\n/* edited */\n'); bumpApp(tmp, '9.9.9');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 0, r.out.slice(0, 300));
  assert.notStrictEqual(release(tmp), old); assert(/^9\.9\.9\+/.test(release(tmp)));
});
test('a script changed with its own version bumped but the release not bumped is refused', () => {
  const tmp = deployCopy(), snapshot = sum(tmp), f = 'dev/app/pace.js', s = read(tmp, f), m = s.split('\n')[0].match(/'(\d+\.\d+\.)(\d+)'/);
  assert(m, 'line 1 of pace.js holds its version');
  write(tmp, f, s.replace(m[0], "'" + m[1] + (Number(m[2]) + 1) + "'") + '\n;this.__edited = 1;\n');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code + ': ' + r.out.slice(0, 200)); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
});
test('a changed manifest or icon is also a change that needs a new release', () => {
  const tmp = deployCopy(), snapshot = sum(tmp); write(tmp, 'dev/app/manifest.json', read(tmp, 'dev/app/manifest.json').replace(/\s*$/, '\n\n'));
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
});
test('a file removed from dev/app is also a change that needs a new release', () => {
  const tmp = deployCopy(), snapshot = sum(tmp); fs.rmSync(path.join(tmp, 'dev/app/icon.svg'));
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
});

// ---- Task 4: the checks run before deploy/ is touched ----
test('a stray data file in dev/app is refused and deploy/ is byte-identical afterwards', () => {
  const tmp = deployCopy(), before = sum(tmp);
  write(tmp, 'dev/app/real.csv', 'a,b\n1,2\n'); bumpApp(tmp, '9.9.9');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(/STOP: non-code files/.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), before, 'deploy/ changed even though the build was refused');
});
test('a try data file that is not marked "fake": true is refused and deploy/ is unchanged', () => {
  const tmp = deployCopy(), before = sum(tmp), d = path.join(tmp, 'dev/test-data');
  const f = fs.readdirSync(d).filter(n => /TEST.*\.json$/.test(n)).sort().pop(), o = JSON.parse(read(tmp, 'dev/test-data/' + f));
  delete o.fake; write(tmp, 'dev/test-data/' + f, JSON.stringify(o)); bumpApp(tmp, '9.9.9');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(/not marked "fake": true/.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), before, 'deploy/ changed even though the build was refused');
});
test('a data file without TEST in its name in dev/test-data is refused and deploy/ is unchanged', () => {
  const tmp = deployCopy(), before = sum(tmp);
  write(tmp, 'dev/test-data/zz-real-export.csv', 'a,b\n1,2\n'); bumpApp(tmp, '9.9.9');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(/not marked TEST/.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), before, 'deploy/ changed even though the build was refused');
});

const candidateParent = tmp => path.join(tmp, '.awana-deploy');
const leftovers = tmp => fs.readdirSync(candidateParent(tmp)).filter(name => name !== 'lock.guard');
const active = tmp => {
  const names = leftovers(tmp).filter(name => name.startsWith('candidate.'));
  assert.strictEqual(names.length, 1, 'expected one recovery candidate');
  return path.join(candidateParent(tmp), names[0]);
};

function fault(tmp, command, cases) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-n80-fault-'));
  tmps.push(dir);
  const executable = checkedOutput('sh', ['-c', 'command -v "$1"', 'resolve', command]).trim();
  const count = path.join(dir, 'hits');
  fs.writeFileSync(path.join(dir, command), `#!/bin/sh
hit() { printf '%s\\n' "$*" >> "$AWANA_FAULT_HITS"; }
real() { "${executable}" "$@"; }
case "$*" in
${cases}
esac
exec "${executable}" "$@"
`, { mode: 0o755 });
  const env = { ...gitEnv, PATH: dir + path.delimiter + gitEnv.PATH, AWANA_FAULT_HITS: count };
  return {
    env,
    run: (channel = 'live') => runWithEnv(tmp, env, channel),
    hits: () => read(dir, 'hits').trimEnd().split('\n'),
  };
}

function outputUnchanged(tmp, before, result, diagnostic) {
  assert.notStrictEqual(result.code, 0, result.out);
  assert.match(result.out, diagnostic);
  assert.doesNotMatch(result.out, /^deploy\/(?:playtest\/)?app\/sw\.js$|refreshed/m);
  assert.strictEqual(sum(tmp), before, 'deploy/ changed in a failed transaction');
  assert.deepStrictEqual(leftovers(tmp), []);
}

function changedCopy() {
  const tmp = deployCopy();
  bumpApp(tmp, '9.9.9');
  write(tmp, 'deploy/index.html', '<!doctype html><title>TEST previous redirect</title>');
  return tmp;
}

function recoveryBeforeBuild(tmp, before) {
  write(tmp, 'dev/app/n80-TEST.csv', 'TEST');
  outputUnchanged(tmp, before, run(tmp, 'live'), /NOTE: recovered[\s\S]*STOP: non-code files/);
  fs.unlinkSync(path.join(tmp, 'dev/app/n80-TEST.csv'));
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
    bumpApp(tmp, '9.9.9');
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

const appAside = `*' deploy/app '*'/old-app')`;
const appIn = `*'/tree/app deploy/app')`;
const indexIn = `*'/tree/index.html deploy/index.html')`;
const appBack = `*'/old-app '*'/deploy/app')`;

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
  assert.match(release(tmp), /^9\.9\.9\+/);
  recoveryBeforeBuild(tmp, sum(tmp));
});

test('interrupted committed cleanup keeps the installed output', () => {
  const tmp = changedCopy();
  const shim = fault(tmp, 'mv', `*candidate.*' '*cleanup.*) hit cleanup; real "$@" || exit $?; kill -KILL "$PPID"; exit 0 ;;`);
  assert.notStrictEqual(shim.run().code, 0);
  assert.deepStrictEqual(shim.hits(), ['cleanup']);
  assert(leftovers(tmp).some(name => name.startsWith('cleanup.')));
  assert.match(release(tmp), /^9\.9\.9\+/);
  const before = sum(tmp);
  write(tmp, 'dev/app/n80-TEST.csv', 'TEST');
  outputUnchanged(tmp, before, run(tmp, 'live'), /STOP: non-code files/);
});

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

tmps.forEach(t => fs.rmSync(t, { recursive: true, force: true }));
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

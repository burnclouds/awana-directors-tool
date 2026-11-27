// N74 channel and checkout guards, scratch isolation, and detached build records.
// Usage: node dev/app/test/make-deploy-channel.test.js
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
const sum = tmp => checkedOutput('/bin/sh', ['-c', 'find deploy -type f -print0 | sort -z | xargs -0 cat | md5sum; find deploy -type f | sort | md5sum'], { cwd: tmp });
const bumpApp = (tmp, v) => write(tmp, 'dev/app/index.html', read(tmp, 'dev/app/index.html').replace(/(name="app-version" content=")[^"]*/, '$1' + v));

const usage = /STOP: say which channel to build/;
const scratchStop = /STOP: the scratch folder must be outside deploy\//;
const marker = '.awana-scratch-task';
const handoff = 'docs/handoff.md';
function markedFor(tmp, task) {
  const checkout = fs.statSync(tmp, { bigint: true });
  return checkout.dev + ':' + checkout.ino + '\n' + task + '\n';
}
const channels = ['live', 'playtest'];
const taskEnv = { ...gitEnv, AWANA_SCRATCH_TASK: 'TEST-N74' };

function git(tmp, ...args) {
  return checkedOutput('git', args, { cwd: tmp, env: gitEnv }).trim();
}
// Keep one Git template per branch, including an uncommitted template for the unborn case.
const branchTemplates = new Map();
function gitCopy(branch, { detach = false, unborn = false } = {}) {
  if (!branchTemplates.has(branch)) {
    const base = deployCopy();
    git(base, 'init', '-q', '-b', branch);
    if (!unborn) {
      git(base, 'add', 'dev');
      git(base, '-c', 'user.email=test@example.invalid', '-c', 'user.name=TEST', 'commit', '-qm', 'TEST');
    }
    branchTemplates.set(branch, base);
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-md-'));
  tmps.push(tmp);
  checkedOutput('cp', ['-a', branchTemplates.get(branch) + '/.', tmp + '/']);
  if (detach) git(tmp, 'checkout', '-q', '--detach');
  return tmp;
}
function scratchParent() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-n74-'));
  tmps.push(tmp);
  return tmp;
}
function snapshot(dir, { skipPlaytest = false, normalizeSource = false } = {}) {
  const files = {};
  function walk(rel) {
    for (const entry of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      if (!rel && skipPlaytest && entry.name === 'playtest') continue;
      const file = path.join(rel, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (entry.isSymbolicLink()) files[file] = fs.readlinkSync(path.join(dir, file));
      else if (normalizeSource && file === 'app/index.html') {
        files[file] = read(dir, file).replace(/^<meta name="app-source".*\n/m, '');
      } else files[file] = fs.readFileSync(path.join(dir, file));
    }
  }
  walk('');
  return files;
}
function refused(result, expected) {
  assert.strictEqual(result.code, 1, result.out);
  assert.match(result.out, expected);
}
function succeeded(result) {
  assert.strictEqual(result.code, 0, result.out);
}
function checkRefusals(tmp, expected, cases) {
  const before = sum(tmp);
  for (const args of cases) {
    const result = run(tmp, ...args);
    refused(result, expected);
    assert.match(result.out, /deploy\/ was not touched/);
    assert.strictEqual(sum(tmp), before);
  }
}

test('invalid channel and flag arguments stop before writing', () => {
  const tmp = deployCopy();
  checkRefusals(tmp, usage, [
    [], [''], ['staging'], ['LIVE'], ['--channel=live'], ['live', 'playtest'], ['live', '--bad'],
    ['live', '--allow-detached', '--scratch', 'test'], ['live', '--scratch'], ['live', '--scratch', ''],
    ['--allow-detached'], ['live', '--allow-detached'], ['playtest', '--scratch', 'test'],
  ]);
  fs.rmSync(path.join(tmp, 'deploy'), { recursive: true });
  refused(run(tmp), usage);
  assert(!fs.existsSync(path.join(tmp, 'deploy')));
});

test('branch mismatches and flags in the wrong state leave both channels alone', () => {
  for (const branch of ['public', 'main', 'playtest']) {
    const tmp = gitCopy(branch);
    const wrong = branch === 'playtest' ? 'live' : 'playtest';
    checkRefusals(tmp, new RegExp('STOP: the ' + wrong + ' channel is not built on branch ' + branch), [[wrong]]);
    checkRefusals(tmp, usage, [['live', '--scratch', 'test'], ['playtest', '--allow-detached']]);
  }
  const feature = gitCopy('n74-test-branch');
  checkRefusals(feature, /STOP: a feature branch builds only to a scratch folder/, channels.map(channel => [channel]));
  checkRefusals(feature, usage, [['live', '--allow-detached']]);
});

test('feature builds use task-marked scratch folders with distinct cache names', () => {
  const tmp = gitCopy('n74-test-branch'), before = sum(tmp), sha = git(tmp, 'rev-parse', '--short', 'HEAD');
  // A missing leaf under a sibling whose name starts with the checkout name is valid.
  const parent = tmp + '-scratch';
  fs.mkdirSync(parent);
  tmps.push(parent);
  for (const channel of channels) {
    const target = path.join(parent, channel);
    const args = [channel, '--scratch', target];
    const result = runWithEnv(tmp, taskEnv, ...args);
    succeeded(result);
    assert.strictEqual(read(target, marker), markedFor(tmp, 'TEST-N74'));
    assert.match(read(target, 'app/index.html'), new RegExp('name="app-build-kind" content="feature:n74-test-branch@' + sha + '"'));
    const prefix = channel === 'live' ? 'awana-feature-shell-' : 'awana-feature-playtest-shell-';
    assert(read(target, 'app/sw.js').includes(prefix));
    assert.strictEqual(result.out.trimEnd().split('\n').pop(),
      'NOTE: feature-branch build of ' + channel + ' in ' + fs.realpathSync(target) + '; not for deploy/');
    assert.strictEqual(sum(tmp), before);
  }
  const target = path.join(parent, 'live'), args = ['live', '--scratch', target];
  const original = snapshot(target);
  succeeded(runWithEnv(tmp, taskEnv, ...args));
  assert.deepStrictEqual(snapshot(target), original);
  const nextEnv = { ...taskEnv, AWANA_SCRATCH_TASK: 'TEST-NEXT' };
  refused(runWithEnv(tmp, nextEnv, ...args), /requires a new scratch folder/);
  assert.deepStrictEqual(snapshot(target), original);
  const next = path.join(parent, 'next');
  succeeded(runWithEnv(tmp, nextEnv, 'live', '--scratch', next));
  assert.strictEqual(read(next, marker), markedFor(tmp, 'TEST-NEXT'));
  const other = gitCopy('n74-other-branch');
  refused(runWithEnv(other, taskEnv, ...args), /requires a new scratch folder/);
  assert.deepStrictEqual(snapshot(target), original);
  assert.strictEqual(sum(tmp), before);
});

test('scratch refuses missing task metadata, protected paths and linked output', () => {
  const tmp = gitCopy('n74-test-branch'), before = sum(tmp), parent = scratchParent();
  const deploy = path.join(tmp, 'deploy');
  fs.symlinkSync(deploy, path.join(parent, 'alias'));
  const target = path.join(parent, 'target');
  fs.mkdirSync(target);
  refused(run(tmp, 'live', '--scratch', target), /set AWANA_SCRATCH_TASK/);
  refused(runWithEnv(tmp, taskEnv, 'live', '--scratch', target), /requires a new scratch folder/);
  assert.deepStrictEqual(fs.readdirSync(target), []);
  write(target, marker, markedFor(tmp, 'TEST-N74'));
  const index = path.join(target, 'index.html');
  fs.symlinkSync(path.join(deploy, 'index.html'), index);
  for (const dir of ['deploy', 'deploy/app', 'deploy/playtest/app', '.', '..', 'deploy/missing',
    'inside-checkout', path.join(parent, 'alias', 'missing'), target]) {
    refused(runWithEnv(tmp, taskEnv, 'live', '--scratch', dir), scratchStop);
    assert.strictEqual(sum(tmp), before);
  }
  fs.unlinkSync(index);
  fs.linkSync(path.join(deploy, 'index.html'), index);
  refused(runWithEnv(tmp, taskEnv, 'live', '--scratch', target), scratchStop);
  assert.strictEqual(sum(tmp), before);
  const other = gitCopy('n74-other-branch');
  refused(runWithEnv(tmp, taskEnv, 'live', '--scratch', path.join(other, 'scratch')), scratchStop);
  const unborn = gitCopy('n74-unborn', { unborn: true });
  refused(runWithEnv(unborn, taskEnv, 'live', '--scratch', path.join(parent, 'unborn')), /requires a short HEAD SHA/);
  assert(!fs.existsSync(path.join(parent, 'unborn')));
});

test('detached builds require both the channel and override, and record each successful target', () => {
  const tmp = gitCopy('playtest', { detach: true }), sha = git(tmp, 'rev-parse', 'HEAD');
  const original = read(tmp, handoff);
  checkRefusals(tmp, /STOP: HEAD is detached/, channels.map(channel => [channel]));
  checkRefusals(tmp, usage, [['--allow-detached'], ['live', '--scratch', 'test']]);
  assert.strictEqual(read(tmp, handoff), original);
  const deploy = path.join(tmp, 'deploy'), playtest = path.join(deploy, 'playtest');
  const playtestBefore = snapshot(playtest);
  succeeded(run(tmp, 'live', '--allow-detached'));
  assert.deepStrictEqual(snapshot(playtest), playtestBefore);
  const liveBefore = snapshot(deploy, { skipPlaytest: true });
  succeeded(run(tmp, 'playtest', '--allow-detached'));
  assert.deepStrictEqual(snapshot(deploy, { skipPlaytest: true }), liveBefore);
  for (const dir of [deploy, playtest]) {
    assert(read(dir, 'app/index.html').includes('<meta name="app-detached" content="' + sha + '">'));
  }
  const record = read(tmp, handoff);
  assert(record.startsWith(original));
  assert.deepStrictEqual(record.slice(original.length).trim().split('\n'), [
    '## Detached builds', '',
    ...channels.map(channel => new Date().toISOString().slice(0, 10) + ' detached build: channel=' + channel + ' sha=' + sha),
  ]);
});

test('a detached candidate with non-code input leaves both channels and handoff alone', () => {
  const tmp = gitCopy('playtest', { detach: true }), before = sum(tmp), original = read(tmp, handoff);
  write(tmp, 'dev/app/TEST-stray.csv', 'a,b\n1,2\n');
  for (const channel of channels) {
    refused(run(tmp, channel, '--allow-detached'), /STOP: non-code files/);
    assert.strictEqual(sum(tmp), before);
    assert.strictEqual(read(tmp, handoff), original);
  }
});

test('detached handoff failure restores both deployments and suppresses the output listing', () => {
  const tmp = gitCopy('playtest', { detach: true }), deploy = path.join(tmp, 'deploy');
  const before = snapshot(deploy);
  fs.unlinkSync(path.join(tmp, handoff));
  fs.mkdirSync(path.join(tmp, handoff));
  const result = run(tmp, 'playtest', '--allow-detached');
  refused(result, /STOP: could not write the detached build record to docs\/handoff.md/);
  assert.doesNotMatch(result.out, /^deploy\/playtest\/app\/sw\.js$/m);
  assert.doesNotMatch(result.out, /refreshed|detached build: channel=/);
  assert.deepStrictEqual(fs.readdirSync(path.join(tmp, handoff)), []);
  assert.deepStrictEqual(snapshot(deploy), before);
});

test('public and main build ordinary live output even with inherited Git overrides', () => {
  const outside = gitCopy('playtest'), plain = deployCopy();
  const expected = snapshot(path.join(plain, 'deploy'), { skipPlaytest: true, normalizeSource: true });
  for (const branch of ['public', 'main']) {
    const tmp = gitCopy(branch);
    const result = runWithEnv(tmp, { ...gitEnv, GIT_DIR: path.join(outside, '.git'), GIT_WORK_TREE: outside }, 'live');
    succeeded(result);
    assert.doesNotMatch(result.out, /NOTE: plain copy/);
    assert.deepStrictEqual(snapshot(path.join(tmp, 'deploy'), { skipPlaytest: true, normalizeSource: true }), expected);
    assert.doesNotMatch(read(tmp, 'deploy/app/index.html'), /name="app-(build-kind|detached)"/);
  }
});

test('named and nested plain playtest builds preserve live output and retain playtest files', () => {
  const named = gitCopy('playtest'), plain = deployCopy(named);
  // Give the nested copy an enclosing Git repository with a resolvable HEAD.
  for (const tmp of [named, plain]) {
    const deploy = path.join(tmp, 'deploy'), before = snapshot(deploy, { skipPlaytest: true });
    const result = run(tmp, 'playtest');
    succeeded(result);
    assert.deepStrictEqual(snapshot(deploy, { skipPlaytest: true }), before);
    for (const file of ['playtest.js', 'build-channel.js']) {
      assert(fs.existsSync(path.join(deploy, 'playtest/app', file)));
    }
    const index = read(deploy, 'playtest/app/index.html');
    assert.doesNotMatch(index, /name="app-(build-kind|detached)"/);
    if (tmp === plain) {
      assert.match(result.out, /NOTE: plain copy/);
      assert.match(index, /name="app-source" content="unknown"/);
    }
  }
  const playtest = path.join(plain, 'deploy/playtest'), playtestBefore = snapshot(playtest);
  bumpApp(plain, '9.9.9');
  const result = run(plain, 'live');
  succeeded(result);
  assert.match(result.out, /NOTE: plain copy; building live/);
  assert.deepStrictEqual(snapshot(playtest), playtestBefore);
  const index = read(plain, 'deploy/app/index.html');
  assert.match(index, /name="app-version" content="9\.9\.9"/);
  assert.doesNotMatch(index, /build-channel\.js|playtest\.js/);
});

test('both banned live filenames are refused before deployment', () => {
  const tmp = deployCopy(), before = sum(tmp);
  fs.mkdirSync(path.join(tmp, 'dev/app/nested'));
  for (const file of ['dev/app/playtest.js', 'dev/app/nested/build-channel.js']) {
    write(tmp, file, '// TEST\n');
    const result = run(tmp, 'live');
    refused(result, /STOP: playtest file in the live build/);
    assert(result.out.includes(path.basename(file)));
    assert.strictEqual(sum(tmp), before);
    fs.unlinkSync(path.join(tmp, file));
  }
});

test('a partial detached handoff write restores the original bytes and both deployments', () => {
  const tmp = gitCopy('playtest', { detach: true });
  const before = snapshot(path.join(tmp, 'deploy'));
  const limit = 2048 * 1024;
  const original = Buffer.alloc(limit - 18, 'x');
  fs.writeFileSync(path.join(tmp, handoff), original);
  const shims = scratchParent();
  const truncate = checkedOutput('sh', ['-c', 'command -v truncate']).trim();
  const log = path.join(shims, 'length');
  fs.writeFileSync(path.join(shims, 'truncate'), `#!/bin/sh
stat -c %s docs/handoff.md > "$AWANA_LENGTH_LOG" || exit 1
exec "${truncate}" "$@"
`, { mode: 0o755 });
  const env = { ...gitEnv, PATH: shims + path.delimiter + gitEnv.PATH, AWANA_LENGTH_LOG: log };
  const result = captureOutput('bash', ['-c', 'trap "" XFSZ; ulimit -f 2048; exec sh make-deploy.sh playtest --allow-detached'],
    { cwd: tmp, env });
  const out = result.stdout + result.stderr;
  refused({ code: result.status, out }, /STOP: could not write the detached build record/);
  assert.doesNotMatch(out, /refreshed|^deploy\/playtest\/app\/sw\.js$/m);
  assert.strictEqual(Number(fs.readFileSync(log, 'utf8').trim()), limit,
    'the append should have written some bytes before hitting the limit');
  assert.deepStrictEqual(fs.readFileSync(path.join(tmp, handoff)), original);
  assert.deepStrictEqual(snapshot(path.join(tmp, 'deploy')), before);
});

test('a failed validation leaves a reused scratch folder and both deployments intact', () => {
  const tmp = gitCopy('n74-test-branch'), before = snapshot(path.join(tmp, 'deploy'));
  const parent = scratchParent(), target = path.join(parent, 'scratch');
  const args = ['live', '--scratch', target];
  succeeded(runWithEnv(tmp, taskEnv, ...args));
  const oldScratch = snapshot(target);
  fs.mkdirSync(path.join(tmp, 'deploy-config'));
  write(tmp, 'deploy-config/drive-config.js', '// client_secret: TEST\n');
  bumpApp(tmp, '9.9.9');
  const result = runWithEnv(tmp, taskEnv, ...args);
  refused(result, /STOP: content validation failed for live/);
  assert.match(result.out, /live:.*holds a secret/);
  assert.deepStrictEqual(snapshot(target), oldScratch);
  assert.deepStrictEqual(snapshot(path.join(tmp, 'deploy')), before);
  assert.deepStrictEqual(fs.readdirSync(parent).sort(), ['.scratch.awana-lock.guard', 'scratch']);
});

test('a linked worktree keeps its lock and candidate directory in its own Git directory', () => {
  const tmp = gitCopy('main'), linked = path.join(scratchParent(), 'linked');
  git(tmp, 'add', 'make-deploy.sh', 'BACKLOG.md', 'version-history.html');
  git(tmp, '-c', 'user.email=test@example.invalid', '-c', 'user.name=TEST', 'commit', '-qm', 'TEST builder');
  fs.appendFileSync(path.join(tmp, '.git/info/exclude'), '\n/node_modules\n/deploy\n');
  git(tmp, 'worktree', 'add', '-qb', 'playtest', linked);
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(linked, 'node_modules'));
  assert.strictEqual(git(linked, 'status', '--porcelain'), '');
  succeeded(run(linked, 'playtest'));
  const worktreePath = path.resolve(linked, git(linked, 'rev-parse', '--git-path', 'awana-deploy'));
  const primaryPath = path.resolve(tmp, git(tmp, 'rev-parse', '--git-path', 'awana-deploy'));
  assert.notStrictEqual(worktreePath, primaryPath);
  assert.deepStrictEqual(fs.readdirSync(worktreePath), ['lock.guard']);
  assert(!fs.existsSync(primaryPath));
  assert.strictEqual(git(linked, 'status', '--porcelain'), '');
  assert.deepStrictEqual(fs.readdirSync(path.join(linked, 'deploy')), ['playtest']);
  assert.deepStrictEqual(fs.readdirSync(path.join(linked, 'deploy/playtest')).sort(), ['app', 'index.html']);
});

tmps.forEach(t => fs.rmSync(t, { recursive: true, force: true }));
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

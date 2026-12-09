// N74 plain, public/main, banned-name and linked-worktree builds.
// Usage: node dev/app/test/make-deploy-channel-3.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { makeDeployChannelFixture, usage, scratchStop, marker, handoff, channels, taskEnv: makeTaskEnv } = require('./lib/make-deploy-channel-fixture');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}
const { root, tmps, gitEnv, deployCopy, run, runWithEnv, checkedOutput, captureOutput, read, write, sum, bumpApp, clean,
  git, gitCopy, scratchParent, snapshot, refused, succeeded, checkRefusals, markedFor } = makeDeployChannelFixture();
const taskEnv = makeTaskEnv(gitEnv);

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
  const named = gitCopy('main'), plain = deployCopy(named);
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
  bumpApp(plain, '9.9.9a');
  const result = run(plain, 'live');
  succeeded(result);
  assert.match(result.out, /NOTE: plain copy; building live/);
  assert.deepStrictEqual(snapshot(playtest), playtestBefore);
  const index = read(plain, 'deploy/app/index.html');
  assert.match(index, /name="app-version" content="9\.9\.9a"/);
  assert.doesNotMatch(index, /build-channel\.js|playtest\.js/);
});

test('playtest changes require a new version compared with the committed playtest page', () => {
  const tmp = gitCopy('public');
  git(tmp, 'add', '-f', 'deploy/playtest/app');
  git(tmp, '-c', 'user.email=test@example.invalid', '-c', 'user.name=TEST', 'commit', '-qm', 'TEST playtest baseline');
  succeeded(run(tmp, 'playtest'));

  const script = 'dev/app/pace.js', source = read(tmp, script);
  write(tmp, script, source + '\n// TEST comment omitted by minification\n');
  checkRefusals(tmp, /STOP: source files changed but playtest app-version is unchanged/, [['playtest']]);
  write(tmp, script, source);

  const css = 'dev/app/style.css', deployed = 'deploy/playtest/app/style.css';
  const updated = read(tmp, css) + '\n/* TEST change */\n';
  write(tmp, css, updated);
  // A matching local deploy cannot hide the changed source from the committed baseline.
  write(tmp, deployed, updated);
  checkRefusals(tmp, /STOP: source files changed but playtest app-version is unchanged/, [['playtest']]);
  // Pin the committed letter for this case so future changes to the source release can still use this fixture.
  const index = 'dev/app/index.html', committed = 'deploy/playtest/app/index.html';
  const setMeta = (html, meta, value) => html.replace(
    new RegExp('(name="' + meta + '" content=")[^"]*"'), (_, prefix) => prefix + value + '"');
  const candidate = read(tmp, index).match(/name="app-candidate" content="([^"]*)"/)[1];
  write(tmp, committed, setMeta(read(tmp, committed), 'app-version', candidate + '-playtest.5'));
  git(tmp, 'add', '-f', committed);
  git(tmp, '-c', 'user.email=test@example.invalid', '-c', 'user.name=TEST', 'commit', '-qm', 'TEST playtest build 5 baseline');

  write(tmp, index, setMeta(read(tmp, index), 'app-candidate-build', '4'));
  checkRefusals(tmp, /STOP: playtest app-version moves backward/, [['playtest']]);
  write(tmp, index, setMeta(read(tmp, index), 'app-candidate-build', '6'));
  succeeded(run(tmp, 'playtest'));
  assert.match(read(tmp, committed), /name="app-version" content="\d+\.\d+\.\d+-playtest\.6"/);
  assert.strictEqual(read(tmp, deployed), updated);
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

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

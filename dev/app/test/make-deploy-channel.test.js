// N74 channel and checkout guards and scratch isolation.
// Usage: node dev/app/test/make-deploy-channel.test.js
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

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

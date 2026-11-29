// N74 detached builds and handoff records.
// Usage: node dev/app/test/make-deploy-channel-2.test.js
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

test('a detached playtest build appends one record to the handoff index', () => {
  const tmp = gitCopy('playtest', { detach: true });
  const sha = git(tmp, 'rev-parse', 'HEAD');
  const original = [
    '# Handoff index', '', 'TEST handoff index.', '', '## Open', '', '## Closed', '',
    '## Earlier notes', '', '## Detached builds',
    '2000-01-01 detached build: channel=live sha=' + '0'.repeat(40), '',
  ].join('\n');
  write(tmp, handoff, original);
  const before = new Date().toISOString().slice(0, 10);
  succeeded(run(tmp, 'playtest', '--allow-detached'));
  const after = new Date().toISOString().slice(0, 10);
  const result = read(tmp, handoff);
  assert(result.startsWith(original), 'detached build changed the existing index');
  const suffix = result.slice(original.length);
  const expected = [before, after].map(day => day + ' detached build: channel=playtest sha=' + sha + '\n');
  assert(expected.includes(suffix), 'expected exactly one UTC-dated record for the detached HEAD');
  assert.strictEqual(result.match(/^## Detached builds$/gm).length, 1);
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

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

// Only a complete, passing test run on a clean tree earns the pre-push sweep record.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const root = path.resolve(__dirname, '../../..');

test('sweep records require a complete passing run in a clean repository', async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-sweep-record-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const cwd = path.join(temp, 'repo');
  const log = path.join(temp, 'command.log');
  const env = { ...process.env, AWANA_STRICT_DEPLOY: '1', PROGRESS: path.join(temp, 'progress.log') };

  function run(command, ...args) {
    const output = fs.openSync(log, 'w');
    try {
      const result = spawnSync(command, args, { cwd, env, stdio: ['ignore', output, output], timeout: 90000 });
      if (result.error) throw result.error;
      const text = fs.readFileSync(log, 'utf8');
      assert.equal(result.status, 0, text);
      return text.trim();
    } finally {
      fs.closeSync(output);
    }
  }

  fs.mkdirSync(path.join(cwd, 'dev/app/test/lib'), { recursive: true });
  fs.mkdirSync(path.join(cwd, 'dev/tools'), { recursive: true });
  // pw-dialog-compat.js loads app-dialogs.js when Playwright is installed, so the fixture needs both.
  for (const file of ['dev/tools/run-tests.sh', 'dev/tools/run-one-test.sh', 'dev/app/test/lib/pw-dialog-compat.js', 'dev/app/test/lib/app-dialogs.js']) {
    fs.copyFileSync(path.join(root, file), path.join(cwd, file));
  }
  const tracked = path.join(cwd, 'dev/app/fixture.js');
  const contents = '// original\n';
  fs.writeFileSync(tracked, contents);
  fs.writeFileSync(path.join(cwd, 'dev/app/test/passing.test.js'), "console.log('1 passed, 0 failed');\n");
  fs.writeFileSync(path.join(cwd, 'dev/app/test/restore.test.js'), [
    "require('node:fs').writeFileSync('fixture.js', " + JSON.stringify(contents) + ');',
    "console.log('1 passed, 0 failed');"
  ].join('\n'));
  run('git', 'init', '--quiet', '--template=');
  run('git', 'add', '.');
  run('git', '-c', 'user.name=Sweep test', '-c', 'user.email=sweep@example.invalid',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', 'commit', '--quiet', '-m', 'Fixture');
  const record = path.resolve(cwd, run('git', 'rev-parse', '--git-path', 'awana-last-sweep'));

  function verifyPartialRun(arg, count) {
    const text = run('sh', 'dev/tools/run-tests.sh', arg);
    assert.match(text, new RegExp('^-- ' + count + ' ok, 0 skipped, 0 failed', 'm'));
    assert.equal(run('git', 'status', '--porcelain'), '', 'fixture must be clean at the record check');
    assert.equal(fs.existsSync(record), false, 'partial run wrote a sweep record');
    return text;
  }

  await t.test('zero matching files', () => verifyPartialRun('zzz-no-such-test', 0));
  await t.test('one matching Node test', () => verifyPartialRun('passing.test', 1));
  await t.test('--changed restores the tracked file before the record check', () => {
    fs.writeFileSync(tracked, '// changed\n');
    const text = verifyPartialRun('--changed', 2);
    assert.match(text, /^--changed: 1 changed file\(s\), 2 test\(s\) name them$/m);
  });
  await t.test('an unfiltered passing run records the unchanged HEAD', () => {
    assert.equal(run('git', 'status', '--porcelain'), '');
    const sha = run('git', 'rev-parse', 'HEAD');
    const text = run('sh', 'dev/tools/run-tests.sh');
    assert.match(text, /^-- 2 ok, 0 skipped, 0 failed/m);
    assert.match(fs.readFileSync(record, 'utf8'), new RegExp('^' + sha + ' \\d{4}-\\d{2}-\\d{2}\\n$'));
    assert.equal(run('git', 'rev-parse', 'HEAD'), sha);
    assert.equal(run('git', 'status', '--porcelain'), '');
  });
});

test('parallel and serial heartbeats are mirrored to the progress log', t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-heartbeat-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const write = (file, contents, mode) => fs.writeFileSync(path.join(temp, file), contents, { mode });
  for (const dir of ['dev/tools', 'dev/app/test', 'bin']) fs.mkdirSync(path.join(temp, dir), { recursive: true });
  fs.copyFileSync(path.join(root, 'dev/tools/run-tests.sh'), path.join(temp, 'dev/tools/run-tests.sh'));
  const serial = ['make-deploy-channel-2.test.js', 'make-deploy-channel-3.test.js'];
  for (const file of ['heartbeat.test.js', ...serial]) write('dev/app/test/' + file, '');

  // Advance the runner's clock without a 30-second delay. A stand-in worker keeps
  // the parallel test running until it sees a heartbeat and records serial starts.
  write('clock', '0\n');
  write('bin/date', '#!/bin/sh\ncase "$1" in +%s) cat clock ;; *) echo 00:00:00 ;; esac\n', 0o755);
  write('bin/sleep', [
    '#!/bin/sh',
    '[ "$1" = 2 ] || exit 1',
    'now=$(cat clock)',
    '[ "$now" -lt 30 ] || exec /bin/sleep 0.02',
    'printf "%s\\n" "$(( now + 2 ))" > clock.next',
    'mv clock.next clock',
    '/bin/sleep 0.02',
  ].join('\n') + '\n', 0o755);
  write('dev/tools/run-one-test.sh', [
    'echo "start $5" >> "$PROGRESS"',
    'if [ "$5" = heartbeat.test.js ]; then',
    '  echo 0 > "$2/$5.run"',
    '  timeout 4 sh -c \'while ! grep -q heartbeat: "$PROGRESS"; do /bin/sleep 0.02; done\' || exit 1',
    '  rm "$2/$5.run"',
    'fi',
    'echo "ok|" > "$2/$5.res"',
  ].join('\n') + '\n');

  const progress = path.join(temp, 'progress.log');
  const stdout = path.join(temp, 'stdout.log');
  const output = fs.openSync(stdout, 'w');
  try {
    const result = spawnSync('sh', ['dev/tools/run-tests.sh', '.test.js'], {
      cwd: temp, env: { ...process.env, PATH: path.join(temp, 'bin') + ':' + process.env.PATH, PROGRESS: progress },
      stdio: ['ignore', output, output], timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0);
  } finally { fs.closeSync(output); }
  const progressLines = fs.readFileSync(progress, 'utf8').trim().split('\n');
  const heartbeats = progressLines.filter(line => line.includes('heartbeat:'));
  assert.deepEqual(heartbeats, fs.readFileSync(stdout, 'utf8').split('\n').filter(line => line.includes('heartbeat:')));
  assert.equal(heartbeats.length, 3);
  assert.match(heartbeats[0], /0\/3 done, 0m30s elapsed; running: heartbeat\.test\.js\(30s\)/);
  serial.forEach((file, i) => {
    assert(heartbeats[i + 1].endsWith('running: ' + file + '(0s)'));
    assert.equal(progressLines[progressLines.indexOf(heartbeats[i + 1]) + 1], 'start ' + file);
  });
});

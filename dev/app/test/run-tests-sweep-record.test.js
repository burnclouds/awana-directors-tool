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
  for (const file of ['dev/tools/run-tests.sh', 'dev/tools/run-one-test.sh', 'dev/app/test/lib/pw-dialog-compat.js']) {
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

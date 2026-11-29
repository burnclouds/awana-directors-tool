const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const runner = path.resolve(__dirname, '../../tools/run-one-test.sh');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'run-one-test-'));
try {
  const testDir = path.join(temp, 'test');
  fs.mkdirSync(path.join(testDir, 'lib'), { recursive: true });
  fs.writeFileSync(path.join(testDir, 'lib', 'pw-dialog-compat.js'), '');

  const fixture = 'skip-and-fail.test.js';
  const marker = 'SKIP: needs real files';
  fs.writeFileSync(path.join(testDir, fixture), `console.log(${JSON.stringify(marker)});\nprocess.exitCode = 1;\n`);
  execFileSync('sh', [runner, temp, temp, '1', '0', fixture], {
    env: { ...process.env, PROGRESS: path.join(temp, 'progress.log') },
  });

  assert.strictEqual(fs.readFileSync(path.join(temp, fixture + '.log'), 'utf8').trim(), marker);
  assert.strictEqual(fs.readFileSync(path.join(temp, fixture + '.res'), 'utf8').trim(), 'FAIL|exit 1');

  const skipFixture = 'skip-and-exit-zero.test.js';
  fs.writeFileSync(path.join(testDir, skipFixture), `console.log(${JSON.stringify(marker)});\nprocess.exitCode = 0;\n`);
  execFileSync('sh', [runner, temp, temp, '1', '0', skipFixture], {
    env: { ...process.env, PROGRESS: path.join(temp, 'progress.log') },
  });
  assert.strictEqual(fs.readFileSync(path.join(temp, skipFixture + '.res'), 'utf8').trim(), 'SKIP|needs real files');

  const passFixture = 'pass-and-exit-zero.test.js';
  const summary = '1 passed, 0 failed';
  fs.writeFileSync(path.join(testDir, passFixture), `console.log(${JSON.stringify(summary)});\nprocess.exitCode = 0;\n`);
  execFileSync('sh', [runner, temp, temp, '1', '0', passFixture], {
    env: { ...process.env, PROGRESS: path.join(temp, 'progress.log') },
  });
  assert.strictEqual(fs.readFileSync(path.join(temp, passFixture + '.res'), 'utf8').trim(), 'ok|1 passed, 0 failed');

  console.log('1 passed, 0 failed');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

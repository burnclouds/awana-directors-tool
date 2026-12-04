const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { makeDeployFixture } = require('./make-deploy-fixture');

const candidateParent = tmp => path.join(tmp, '.awana-deploy');
const leftovers = tmp => fs.readdirSync(candidateParent(tmp)).filter(name => name !== 'lock.guard');
const appIn = `*'/tree/app deploy/app')`;
const indexIn = `*'/tree/index.html deploy/index.html')`;

const active = tmp => {
  const names = leftovers(tmp).filter(name => name.startsWith('candidate.'));
  assert.strictEqual(names.length, 1, 'expected one recovery candidate');
  return path.join(candidateParent(tmp), names[0]);
};

function makeDeployTransactionFixture() {
  const fixture = makeDeployFixture();
  const { tmps, gitEnv, deployCopy, run, runWithEnv, checkedOutput, read, write, sum, bumpApp } = fixture;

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
    bumpApp(tmp, '9.9.9a');
    write(tmp, 'deploy/index.html', '<!doctype html><title>TEST previous redirect</title>');
    return tmp;
  }

  function recoveryBeforeBuild(tmp, before) {
    write(tmp, 'dev/app/n80-TEST.csv', 'TEST');
    outputUnchanged(tmp, before, run(tmp, 'live'), /NOTE: recovered[\s\S]*STOP: non-code files/);
    fs.unlinkSync(path.join(tmp, 'dev/app/n80-TEST.csv'));
  }

  return { ...fixture, fault, outputUnchanged, changedCopy, recoveryBeforeBuild };
}

module.exports = { makeDeployTransactionFixture, candidateParent, leftovers, active, appIn, indexIn };

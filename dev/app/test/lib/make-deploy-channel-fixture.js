// Temporary build fixtures shared by the three make-deploy channel suites.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');

const usage = /STOP: say which channel to build/;
const scratchStop = /STOP: the scratch folder must be outside deploy\//;
const marker = '.awana-scratch-task';
const handoff = 'docs/handoff.md';
const channels = ['live', 'playtest'];
const taskEnv = gitEnv => ({ ...gitEnv, AWANA_SCRATCH_TASK: 'TEST-N74' });

function makeDeployChannelFixture() {
  const root = path.join(__dirname, '..', '..', '..', '..');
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
      sh('cp "' + root + '/dev/tools/pc-credentials.js" dev/tools/');      // the content check loads this (Planning Center credential rules)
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
  function markedFor(tmp, task) {
    const checkout = fs.statSync(tmp, { bigint: true });
    return checkout.dev + ':' + checkout.ino + '\n' + task + '\n';
  }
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
  const clean = () => tmps.forEach(t => fs.rmSync(t, { recursive: true, force: true }));
  return { root, tmps, gitEnv, deployCopy, run, runWithEnv, checkedOutput, captureOutput, read, write, sum, bumpApp, clean,
    git, gitCopy, scratchParent, snapshot, refused, succeeded, checkRefusals, markedFor };
}
module.exports = { makeDeployChannelFixture, usage, scratchStop, marker, handoff, channels, taskEnv };

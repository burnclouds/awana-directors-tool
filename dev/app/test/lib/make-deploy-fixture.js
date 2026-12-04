// Temporary build fixtures shared by the release and transaction suites.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');

function writeDemoFixtures(root, dir) {
  const fixtures = path.join(dir, 'dev/test-data');
  fs.mkdirSync(path.join(fixtures, 'demo'), { recursive: true });
  fs.writeFileSync(path.join(fixtures, 'demo/manifest.json'), JSON.stringify({
    data: 'club-TEST.json',
    export: 'z baseline TEST.csv',
    import: 'a import TEST.csv'
  }));
  fs.writeFileSync(path.join(fixtures, 'club-TEST.json'), '{"fake":true}');
  fs.writeFileSync(path.join(fixtures, 'z baseline TEST.csv'), 'TEST,baseline\n');
  fs.writeFileSync(path.join(fixtures, 'a import TEST.csv'), 'TEST,import\n');
  const selector = 'dev/tools/select-demo-fixtures.js';
  fs.copyFileSync(path.join(root, selector), path.join(dir, selector));
}

function makeDeployFixture() {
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
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-md-')); tmps.push(dir);
      const sh = c => checkedOutput('/bin/sh', ['-c', c], { cwd: dir });
      sh('mkdir -p dev/tools deploy');
      fs.copyFileSync(path.join(root, 'make-deploy.sh'), path.join(dir, 'make-deploy.sh'));
      sh('cp -r "' + root + '/dev/app" dev/app && rm -rf dev/app/test');
      fs.mkdirSync(path.join(dir, 'dev/app/test'));
      fs.copyFileSync(path.join(root, 'dev/app/test/deploy-contents.test.js'), path.join(dir, 'dev/app/test/deploy-contents.test.js'));
      writeDemoFixtures(root, dir);
      sh('cp "' + root + '/dev/tools/minify.js" dev/tools/');
      sh('cp "' + root + '/dev/tools/pc-credentials.js" dev/tools/');      // the content check loads this (Planning Center credential rules)
      sh('cp "' + root + '/dev/tools/backlog-html.js" dev/tools/');
      sh('cp "' + root + '/BACKLOG.md" "' + root + '/version-history.html" .');
      sh('cp "' + root + '/dev/tools/stamp-source.sh" dev/tools/');      // N9 point 7: the deploy stamps the source commit with this script
      sh('ln -s "' + root + '/node_modules" node_modules');
      const r = run(dir, 'live'); assert.strictEqual(r.code, 0, 'first deploy of the copy: ' + r.out.slice(0, 300));
      const playtest = run(dir, 'playtest');
      assert.strictEqual(playtest.code, 0, 'first playtest deploy: ' + playtest.out);
      fs.mkdirSync(path.join(dir, 'docs'));
      fs.writeFileSync(path.join(dir, 'docs/handoff.md'), '# TEST handoff\n');
      template = dir;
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
  const clean = () => tmps.forEach(t => fs.rmSync(t, { recursive: true, force: true }));
  return { tmps, gitEnv, deployCopy, run, runWithEnv, checkedOutput, read, write, release, sum, bumpApp, clean };
}
module.exports = { makeDeployFixture, writeDemoFixtures };

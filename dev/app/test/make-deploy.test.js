// make-deploy.sh on a temporary copy of the project: a changed build must carry a new release id (app-version + app-build),
// with privacy checks before writing deploy output.
// Usage: node test/make-deploy.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { makeDeployFixture } = require('./lib/make-deploy-fixture');
const { deployCopy, run, read, write, release, sum, bumpApp, clean } = makeDeployFixture();
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}

const STOP = /STOP: files changed but app-version and app-build are unchanged/;

test('an unchanged rebuild passes', () => {
  const tmp = deployCopy(), r = run(tmp, 'live'); assert.strictEqual(r.code, 0, r.out.slice(0, 300)); assert(!/STOP/.test(r.out));
});
test('a first deploy (no deploy folder) passes', () => {
  const tmp = deployCopy(); fs.rmSync(path.join(tmp, 'deploy'), { recursive: true, force: true });
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 0, r.out.slice(0, 300)); assert(release(tmp));
  assert.match(read(tmp, 'deploy/app/version-history.html'), /href="backlog.html"/);
  assert.match(read(tmp, 'deploy/app/backlog.html'), /href="version-history.html"/);
  assert.match(read(tmp, 'deploy/app/sw.js'), /"backlog.html"/);
});
test('changing style.css without bumping the release is refused and deploy/ keeps the old file', () => {
  const tmp = deployCopy(), snapshot = sum(tmp), before = read(tmp, 'deploy', 'app', 'style.css');
  write(tmp, 'dev/app/style.css', read(tmp, 'dev/app/style.css') + '\n/* edited */\n');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
  assert.strictEqual(read(tmp, 'deploy', 'app', 'style.css'), before);
});
test('changing style.css and bumping the release passes, and the service worker carries the new release', () => {
  const tmp = deployCopy(), old = release(tmp);
  write(tmp, 'dev/app/style.css', read(tmp, 'dev/app/style.css') + '\n/* edited */\n'); bumpApp(tmp, '9.9.9');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 0, r.out.slice(0, 300));
  assert.notStrictEqual(release(tmp), old); assert(/^9\.9\.9\+/.test(release(tmp)));
});
test('a script changed with its own version bumped but the release not bumped is refused', () => {
  const tmp = deployCopy(), snapshot = sum(tmp), f = 'dev/app/pace.js', s = read(tmp, f), m = s.split('\n')[0].match(/'(\d+\.\d+\.)(\d+)'/);
  assert(m, 'line 1 of pace.js holds its version');
  write(tmp, f, s.replace(m[0], "'" + m[1] + (Number(m[2]) + 1) + "'") + '\n;this.__edited = 1;\n');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code + ': ' + r.out.slice(0, 200)); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
});
test('a changed manifest or icon is also a change that needs a new release', () => {
  const tmp = deployCopy(), snapshot = sum(tmp); write(tmp, 'dev/app/manifest.json', read(tmp, 'dev/app/manifest.json').replace(/\s*$/, '\n\n'));
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
});
test('a file removed from dev/app is also a change that needs a new release', () => {
  const tmp = deployCopy(), snapshot = sum(tmp); fs.rmSync(path.join(tmp, 'dev/app/icon.svg'));
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(STOP.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), snapshot);
});

// ---- Task 4: the checks run before deploy/ is touched ----
test('a stray data file in dev/app is refused and deploy/ is byte-identical afterwards', () => {
  const tmp = deployCopy(), before = sum(tmp);
  write(tmp, 'dev/app/real.csv', 'a,b\n1,2\n'); bumpApp(tmp, '9.9.9');
  const r = run(tmp, 'live'); assert.strictEqual(r.code, 1, 'exit ' + r.code); assert(/STOP: non-code files/.test(r.out), r.out.slice(0, 300));
  assert.strictEqual(sum(tmp), before, 'deploy/ changed even though the build was refused');
});
const demoManifest = 'dev/test-data/demo/manifest.json';
function editDemoManifest(tmp, edit) {
  const manifest = JSON.parse(read(tmp, demoManifest));
  edit(manifest);
  write(tmp, demoManifest, JSON.stringify(manifest));
}
function assertDemo(tmp, dir, expected) {
  assert.deepStrictEqual(JSON.parse(read(tmp, dir, 'manifest.json')), expected);
  const names = Object.values(expected).filter(Boolean);
  assert.deepStrictEqual(fs.readdirSync(path.join(tmp, dir)).sort(), [...names, 'manifest.json'].sort());
  for (const name of names) {
    assert.strictEqual(read(tmp, dir, name), read(tmp, 'dev/test-data', name), name);
  }
}

test('demo roles select exact TEST files with spaces regardless of filename sort order', () => {
  const tmp = deployCopy();
  write(tmp, 'dev/test-data/zzz extra TEST.json', '{"fake":true,"unused":true}');
  write(tmp, 'dev/test-data/zzz extra TEST.csv', 'TEST,unused\n');
  const r = run(tmp, 'live');
  assert.strictEqual(r.code, 0, r.out);
  assertDemo(tmp, 'deploy/app/try', {
    data: 'club-TEST.json', export: 'z baseline TEST.csv', import: 'a import TEST.csv'
  });
});
test('an empty import removes the previous import fixture and leaves the runtime import empty', () => {
  const tmp = deployCopy();
  editDemoManifest(tmp, manifest => { manifest.import = ''; });
  const r = run(tmp, 'playtest');
  assert.strictEqual(r.code, 0, r.out);
  assertDemo(tmp, 'deploy/playtest/app/try', {
    data: 'club-TEST.json', export: 'z baseline TEST.csv', import: ''
  });
});

function refusedDemo(edit, diagnostic) {
  const tmp = deployCopy(), before = sum(tmp);
  edit(tmp);
  const r = run(tmp, 'live');
  assert.strictEqual(r.code, 1, r.out);
  assert.match(r.out, diagnostic);
  assert.match(r.out, /deploy\/ was not touched/);
  assert.strictEqual(sum(tmp), before, 'deploy/ changed even though the build was refused');
}

for (const role of ['data', 'export']) {
  test('a demo manifest without required ' + role + ' is refused', () => {
    refusedDemo(tmp => editDemoManifest(tmp, manifest => { delete manifest[role]; }), /must name a TEST/);
  });
}
test('a missing referenced demo file is refused', () => {
  refusedDemo(tmp => editDemoManifest(tmp, manifest => { manifest.import = 'missing TEST.csv'; }), /must reference an existing regular/);
});
test('demo fixture paths with traversal are refused', () => {
  refusedDemo(tmp => editDemoManifest(tmp, manifest => { manifest.data = '../test-data/club-TEST.json'; }), /must name a TEST \.json basename/);
});
test('demo fixture names with the wrong file type are refused', () => {
  refusedDemo(tmp => editDemoManifest(tmp, manifest => { manifest.export = manifest.data; }), /must name a TEST \.csv basename/);
});
test('a demo fixture that is a symlink is refused', () => {
  refusedDemo(tmp => {
    const baseline = path.join(tmp, 'dev/test-data/z baseline TEST.csv');
    fs.unlinkSync(baseline);
    fs.symlinkSync('a import TEST.csv', baseline);
  }, /must reference an existing regular, non-symlink file/);
});
test('a demo fixture that is a directory is refused', () => {
  refusedDemo(tmp => {
    const baseline = path.join(tmp, 'dev/test-data/z baseline TEST.csv');
    fs.unlinkSync(baseline);
    fs.mkdirSync(baseline);
  }, /must reference an existing regular, non-symlink file/);
});
test('two demo roles pointing to the same file are refused', () => {
  refusedDemo(tmp => editDemoManifest(tmp, manifest => { manifest.import = manifest.export; }), /must name distinct files/);
});
test('a try data file that is not marked "fake": true is refused', () => {
  refusedDemo(tmp => write(tmp, 'dev/test-data/club-TEST.json', '{"fake":false}'), /not marked "fake": true/);
});
test('an unselected data file without TEST in its name is refused', () => {
  refusedDemo(tmp => write(tmp, 'dev/test-data/unmarked.csv', 'a,b\n1,2\n'), /not marked TEST/);
});

clean();
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

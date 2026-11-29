// dev/tools/check-docs-for-names.js reports file and line for a tracked file that holds a full name from a data file, never the name, and exits 1.
// Uses the invented TEST data file as the "real" one and a temporary git repository.
const assert = require('assert'), cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const Season = require('../season.js'), M = require('../model.js');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}
const td = path.join(__dirname, '..', '..', 'test-data'), tool = path.join(__dirname, '..', '..', 'tools', 'check-docs-for-names.js');
const dataFile = path.join(td, fs.readdirSync(td).filter(f => /TEST.*\.json$/.test(f)).sort().pop());
const data = Season.fromJson(fs.readFileSync(dataFile, 'utf8'));
// one invented person whose first and last names are both 5+ plain letters
const p = Object.values(data.roster.people).map(e => e.pc).find(pc => /^[A-Za-z]{5,}$/.test(pc[M.C.FIRST]) && /^[A-Za-z]{5,}$/.test(pc[M.C.LAST]));
const first = p[M.C.FIRST], last = p[M.C.LAST];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-names-'));
const git = (...a) => cp.execFileSync('git', a, { cwd: tmp, stdio: 'pipe' });
const commit = (file, text) => { fs.writeFileSync(path.join(tmp, file), text); git('add', '.'); git('commit', '-q', '-m', 'x'); };
git('init', '-q'); git('config', 'user.email', 't@example.com'); git('config', 'user.name', 't');
fs.mkdirSync(path.join(tmp, 'dev', 'test-data'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'dev', 'test-data', 'invented.md'), first + ' ' + last + ' is invented\n');
fs.writeFileSync(path.join(tmp, 'clean.md'), 'nothing here\n');
commit('notes.md', 'line one\nthe list: ' + first + ' ' + last + ' came late\nline three\n');
function runWithData(operand, ...extra) {
  const result = cp.spawnSync('node', [tool, operand, '--root', tmp, ...extra], { encoding: 'utf8' });
  if (result.error) throw result.error;
  assertRedacted(result, 'SKIP: needs real files', first, last);
  return result;
}
const run = (...extra) => runWithData(dataFile, ...extra);
const printed = (r, w) => (r.stdout + r.stderr).toLowerCase().includes(w.toLowerCase());
function assertRedacted(result, ...values) {
  for (const value of values) {
    assert(![result.stdout, result.stderr].some(stream => stream.toLowerCase().includes(value.toLowerCase())),
      'checker output contains a forbidden value');
  }
}

test('a tracked file with a full name from the data file is reported by file and line, and the name is not printed', () => {
  const r = run(), out = r.stdout + r.stderr;
  assert.strictEqual(r.status, 1, 'exit ' + r.status);
  assert(/notes\.md:2\b/.test(out), 'file and line printed: ' + out.slice(0, 200));
  assert(!printed(r, first) && !printed(r, last), 'a name was printed');
  assert(!/clean\.md/.test(out) && !/dev\/test-data/.test(out), 'clean and invented files are not listed');
});
test('"Last, First" is a full name too, and --show masks it', () => {
  commit('notes.md', 'the list: ' + last + ', ' + first + '\n');
  const r = run('--show'); assert.strictEqual(r.status, 1);
  assert(/\[NAME\]/.test(r.stdout), 'masked line shown'); assert(!printed(r, first) && !printed(r, last), 'a name was printed with --show');
});
test('a first name alone is not a hit by default, and is with --strict', () => {
  commit('notes.md', 'only ' + first + ' came\n');
  assert.strictEqual(run().status, 0, 'default run passes'); const r = run('--strict'); assert.strictEqual(r.status, 1, 'strict run fails'); assert(!printed(r, first), 'name printed');
});
test('after the name is taken out the check passes, and a name inside a longer word is not a match', () => {
  commit('notes.md', 'x' + first.toLowerCase() + ' ' + last.toLowerCase() + 'y and ' + first.toLowerCase() + 'ing ' + last.toLowerCase() + 's\n');
  const r = run('--strict'); assert.strictEqual(r.status, 0, 'exit ' + r.status + ': ' + (r.stdout + r.stderr).slice(0, 200));
});
const fullName = first + ' ' + last;
const write = (file, contents) => fs.writeFileSync(path.join(tmp, file), contents);
const remove = file => fs.rmSync(path.join(tmp, file), { recursive: true, force: true });
const output = result => result.stdout + result.stderr;

test('an untracked full name is reported only with --untracked', () => {
  const dir = 'untracked-notes';
  const file = dir + '/notes.md';
  try {
    fs.mkdirSync(path.join(tmp, dir));
    write(file, 'line one\n' + fullName + '\n');
    const enabled = run('--untracked');
    assert.strictEqual(enabled.status, 1);
    assert(/^untracked-notes\/notes\.md:2$/m.test(output(enabled)), 'untracked line reported');
    const disabled = run();
    assert.strictEqual(disabled.status, 0);
    assert(!printed(disabled, file), 'untracked file reported by default');
  } finally {
    remove(dir);
  }
});

test('a clean untracked file is counted in the scope summary', () => {
  const file = 'untracked-clean.md';
  try {
    write(file, 'nothing here\n');
    const r = run('--untracked');
    assert.strictEqual(r.status, 0);
    assert(/\b1 untracked files\b/.test(output(r)), 'one untracked file counted');
  } finally {
    remove(file);
  }
});

test('repeatable --include scans ignored and filtered files and rejects an outside file', () => {
  const ignored = 'ignored-notes.md';
  const fixture = 'dev/test-data/invented.md';
  const nonstandard = 'notes.custom';
  const scratch = fs.mkdtempSync(path.join(path.dirname(tmp), 'awana-names-include-'));
  const marker = 'outside-include-marker';
  const outside = path.join(scratch, marker + '.md');
  try {
    write('.gitignore', ignored + '\n');
    write(ignored, fullName + '\n');
    write(nonstandard, fullName + '\n');
    assert.strictEqual(run().status, 0);
    assert.strictEqual(run('--untracked').status, 0);
    const included = run('--include', ignored, '--include', fixture, '--include', nonstandard);
    assert.strictEqual(included.status, 1);
    const lines = output(included).split(/\r?\n/);
    for (const file of [ignored, fixture, nonstandard]) {
      assert(lines.includes(file + ':1'), 'included line reported for ' + file);
    }
    fs.writeFileSync(outside, fullName + '\n');
    const rejected = run('--include', outside);
    assert.strictEqual(rejected.status, 2);
    assertRedacted(rejected, outside, marker);
  } finally {
    remove('.gitignore');
    remove(ignored);
    remove(nonstandard);
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('--untracked skips files under dev/test-data', () => {
  const file = 'dev/test-data/untracked-invented.md';
  try {
    write(file, fullName + '\n');
    const r = run('--untracked');
    assert.strictEqual(r.status, 0);
    assert(!printed(r, file), 'excluded fixture reported');
  } finally {
    remove(file);
  }
});

test('staged and working-copy hits are reported from the correct copy', () => {
  const file = 'notes.md';
  const intent = 'intent-to-add.md';
  const baseline = fs.readFileSync(path.join(tmp, file));
  try {
    write(file, 'line one\n' + fullName + '\n');
    git('add', '--', file);
    write(file, 'nothing here\n');
    const staged = run();
    assert.strictEqual(staged.status, 1);
    assert(/^notes\.md \(staged\):2$/m.test(output(staged)), 'staged line reported');
    assert(!/^notes\.md:/m.test(output(staged)), 'working-copy hit reported');

    remove(file);
    const deleted = run();
    assert.strictEqual(deleted.status, 1);
    assert(/^notes\.md \(staged\):2$/m.test(output(deleted)), 'staged line reported after deletion');

    write(file, 'nothing here\n');
    git('add', '--', file);
    write(file, 'line one\nline two\n' + fullName + '\n');
    const working = run();
    assert.strictEqual(working.status, 1);
    assert(/^notes\.md:3$/m.test(output(working)), 'working-copy line reported');
    assert(!printed(working, file + ' (staged)'), 'staged hit reported');

    write(file, baseline);
    git('reset', '-q', '--', file);
    write(intent, 'line one\n' + fullName + '\n');
    git('add', '-N', '--', intent);
    const intentToAdd = run();
    assert.strictEqual(intentToAdd.status, 1);
    assert(/^intent-to-add\.md:2$/m.test(output(intentToAdd)), 'intent-to-add line reported');
    assert(!printed(intentToAdd, intent + ' (staged)'), 'intent-to-add reported as staged');
  } finally {
    git('reset', '-q', '--', file, intent);
    write(file, baseline);
    remove(intent);
  }
});

test('unusable data files receive fixed diagnostics without paths or stack frames', () => {
  const scratch = fs.mkdtempSync(path.join(path.dirname(tmp), 'awana-names-data-'));
  const readError = 'cannot read the real data file (path not shown)';
  const probes = [
    ['missing-data-marker', readError],
    ['directory-data-marker', readError],
    ['invalid-json-marker', readError],
    ['empty-season-marker', 'no names found in that data file']
  ];
  try {
    fs.mkdirSync(path.join(scratch, 'directory-data-marker'));
    fs.writeFileSync(path.join(scratch, 'invalid-json-marker'), '{ invalid-json-marker');
    const emptySeason = { ...data, roster: { cols: [], people: {} }, adults: {} };
    fs.writeFileSync(path.join(scratch, 'empty-season-marker'), Season.toJson(emptySeason));
    for (const [marker, diagnostic] of probes) {
      const operand = path.join(scratch, marker);
      const r = runWithData(operand);
      assert.strictEqual(r.status, 2, 'exit for ' + marker);
      assert(output(r).split(/\r?\n/).includes(diagnostic), 'fixed diagnostic printed');
      assertRedacted(r, operand, marker);
      assert(![r.stdout, r.stderr].some(stream => /^\s+at\s+/m.test(stream)), 'stack frame printed');
    }
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

test('data inside the repository is refused even through an outside symlink', () => {
  const marker = 'inside-data-marker';
  const file = marker + '.json';
  const inside = path.join(tmp, file);
  const scratch = fs.mkdtempSync(path.join(path.dirname(tmp), 'awana-names-link-'));
  const linkMarker = 'outside-link-marker';
  const link = path.join(scratch, linkMarker + '.json');
  const diagnostic = 'the real data file is inside the repository folder; move it out (path not shown)';
  try {
    fs.copyFileSync(dataFile, inside);
    fs.symlinkSync(inside, link);
    for (const [operand, ...extra] of [[inside], [inside, '--untracked'], [link]]) {
      const r = runWithData(operand, ...extra);
      assert.strictEqual(r.status, 2);
      assert(output(r).split(/\r?\n/).includes(diagnostic), 'inside-repository diagnostic printed');
      assertRedacted(r, inside, marker, link, linkMarker);
    }
  } finally {
    remove(file);
    fs.rmSync(scratch, { recursive: true, force: true });
  }
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

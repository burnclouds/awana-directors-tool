// N90: check the task index and the detached-build log that the builder appends to.
const assert = require('assert'), fs = require('fs'), path = require('path');
const docs = path.join(__dirname, '..', '..', '..', 'docs');
const read = rel => fs.readFileSync(path.join(docs, rel), 'utf8');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); }
}

const open = '## Open', closed = '## Closed', earlier = '## Earlier notes';
const detached = '## Detached builds';
const headings = ['# Handoff index', open, closed, earlier, detached];
const frozen = 'retired/handoff-full-2026-11-27.md';
const taskName = /^[A-Za-z0-9][A-Za-z0-9.-]*-\d{4}-\d{2}-\d{2}\.md$/;
const record = /^\d{4}-\d{2}-\d{2} detached build: channel=(live|playtest) sha=[0-9a-f]{40}$/;
const lines = read('handoff.md').split('\n');
if (lines.at(-1) === '') lines.pop();
const section = (start, end) => lines.slice(lines.indexOf(start) + 1, lines.indexOf(end)).join('\n');
const taskLinks = text => Array.from(text.matchAll(/\]\(handoff\/([^)]*)\)/g), match => match[1]);
const files = fs.readdirSync(path.join(docs, 'handoff'), { withFileTypes: true });

test('the index title and section headings appear once in order', () => {
  assert.strictEqual(lines[0], headings[0], 'expected the handoff index title');
  assert.deepStrictEqual(lines.filter(line => /^#{1,2} /.test(line)), headings, 'expected ordered index headings with Detached builds last');
});

test('Detached builds contains only builder records', () => {
  assert(lines.includes(detached), 'missing Detached builds');
  for (const line of lines.slice(lines.indexOf(detached) + 1)) {
    assert(record.test(line), 'invalid detached build record');
  }
});

test('task files use dated names', () => {
  for (const file of files) {
    assert(file.isFile() && taskName.test(file.name), 'invalid handoff task file: ' + file.name);
  }
});

test('every task link resolves and every task file is indexed once', () => {
  const names = files.map(file => file.name).sort();
  const links = taskLinks(lines.join('\n'));
  const indexed = taskLinks(section(open, closed) + '\n' + section(closed, earlier)).sort();
  for (const name of links) {
    assert(names.includes(name), 'unresolved handoff link: ' + name);
  }
  assert.deepStrictEqual(indexed, names, 'expected every task file exactly once in Open or Closed');
});

test('task files have titles and required metadata', () => {
  for (const file of files.filter(entry => entry.isFile())) {
    const content = read('handoff/' + file.name);
    assert(/^# \S/.test(content), file.name + ' needs a title');
    for (const label of ['Item', 'Branch and worktree', 'Earlier notes']) {
      assert(content.split('\n').some(line => line.startsWith('- ' + label + ': ') && line.slice(label.length + 4).trim()),
        file.name + ' needs ' + label);
    }
  }
});

test('Earlier notes links to the frozen handoff', () => {
  assert(fs.existsSync(path.join(docs, frozen)), 'missing frozen handoff');
  assert(section(earlier, detached).includes('](' + frozen + ')'), 'missing frozen handoff link');
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

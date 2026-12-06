// R13: check the README inventories, tab groups, wording, settings and headers against the source.
// Usage: node dev/app/test/docs-in-step.test.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { updateReadme } = require('../../tools/generate-readme-inventory.js');
const appDir = path.join(__dirname, '..'), root = path.join(appDir, '..', '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const stripJsComments = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const stripHtmlComments = html => html.replace(/<!--[\s\S]*?-->/g, '');
const lineOf = (text, i) => text.slice(0, i).split('\n').length;
const readme = read('README.md'), backlog = read('BACKLOG.md'), html = read('dev/app/index.html');
const appJs = fs.readdirSync(appDir).filter(f => f.endsWith('.js') && f !== 'sw.js');

test('the generated README inventories are up to date', () => {
  updateReadme(root, { check: true });
});

const fixtureReadme = [
  '# Inventory fixture', '',
  '<!-- test-inventory:start -->', '<!-- test-inventory:end -->', '',
  'Run from dev/app/.', '',
  '<!-- script-inventory:start -->', '<!-- script-inventory:end -->', '',
  'Optional Drive instructions.', ''
].join('\n');
const firstScript = '<script src="first.js"></script>';
const secondScript = '<script defer src=\'second.js\'></script>';
function withInventoryTree(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'readme-inventory-'));
  const write = (file, contents = '') => fs.writeFileSync(path.join(dir, file), contents);
  try {
    fs.mkdirSync(path.join(dir, 'dev/app/test'), { recursive: true });
    write('README.md', fixtureReadme);
    write('dev/app/test/first.test.js');
    write('dev/app/first.js');
    write('dev/app/second.js');
    write('dev/app/index.html', firstScript + '\n' + secondScript);
    updateReadme(dir);
    fn(dir, write, () => fs.readFileSync(path.join(dir, 'README.md')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const inventoryChanges = [
  ['adding a test', (dir, write) => write('dev/app/test/added.test.js'), text => {
    assert.match(text, /- `test\/added\.test\.js`\n- `test\/first\.test\.js`/);
  }],
  ['adding an app script', (dir, write) => write('dev/app/worker.js'), text => {
    assert.match(text, /### Other top-level app scripts\n\n- `worker\.js`/);
  }],
  ['reordering script tags', (dir, write) => write('dev/app/index.html', secondScript + '\n' + firstScript), text => {
    assert.match(text, /### Page scripts in load order\n\n- `second\.js`\n- `first\.js`/);
  }],
  ['removing a test', dir => fs.unlinkSync(path.join(dir, 'dev/app/test/first.test.js')), text => {
    assert(!text.includes('first.test.js'));
  }]
];
for (const [change, mutate, verify] of inventoryChanges) {
  test(change + ' requires README regeneration', () => {
    withInventoryTree((dir, write, readInventory) => {
      const stale = readInventory();
      mutate(dir, write);
      assert.throws(() => updateReadme(dir, { check: true }), /Run node dev\/tools\/generate-readme-inventory\.js/);
      assert.deepStrictEqual(readInventory(), stale);

      assert.strictEqual(updateReadme(dir), true);
      const updated = readInventory();
      verify(updated.toString('utf8'));
      assert.strictEqual(updateReadme(dir, { check: true }), false);
      assert.strictEqual(updateReadme(dir), false);
      assert.deepStrictEqual(readInventory(), updated);
    });
  });
}

test('missing and duplicate markers prevent regeneration without writing', () => {
  withInventoryTree((dir, write, readInventory) => {
    const valid = readInventory().toString('utf8');
    const marker = '<!-- script-inventory:end -->';
    write('dev/app/test/added.test.js');
    for (const replacement of ['', marker + '\n' + marker]) {
      write('README.md', valid.replace(marker, replacement));
      const before = readInventory();
      assert.throws(() => updateReadme(dir), /must contain exactly one <!-- script-inventory:end --> marker/);
      assert.deepStrictEqual(readInventory(), before);
    }
  });
});
test("the README's tab groups are the tab strip", () => {
  const strip = html.slice(html.indexOf('<nav class="tabs"'), html.indexOf('</nav>', html.indexOf('<nav class="tabs"')));
  const groups = [...strip.matchAll(/<div class="tabgrp"[^>]*>([\s\S]*?)\n<\/div>/g)].map(g => ({ name: /grphead[^>]*>\s*([^<]*?)\s*</.exec(g[1])[1], tabs: [...g[1].matchAll(/<button data-tab="[^"]+"[^>]*>([\s\S]*?)<\/button>/g)].map(b => b[1].replace(/<[^>]*>/g, '').trim()) }));
  assert(groups.length >= 4, 'could not read the tab strip (found ' + groups.length + ' groups)');
  const line = readme.split('\n').find(l => /^Tabs, in four groups/.test(l)); assert(line, 'the README line "Tabs, in four groups" was not found');
  const doc = [...line.matchAll(/\*\*([^*]+)\*\* \(([^)]*)\)/g)].map(g => ({ name: g[1], tabs: g[2].split(/,\s*/) }));
  groups.forEach(g => { const d = doc.find(x => x.name === g.name); assert(d, 'README has no group ' + g.name); assert.deepStrictEqual(d.tabs, g.tabs, g.name + ': README ' + d.tabs.join(', ') + ' vs page ' + g.tabs.join(', ')); });
});
test('no user-visible text sends people to a "Progress tab"', () => {
  const hits = [], scan = (label, text) => { for (const m of text.matchAll(/\bProgress tabs?\b/g)) hits.push(label + ':' + lineOf(text, m.index)); };
  appJs.forEach(f => scan(f, stripJsComments(fs.readFileSync(path.join(appDir, f), 'utf8')))); scan('index.html', stripHtmlComments(html)); scan('README.md', readme);
  assert.deepStrictEqual(hits, [], '"Progress tab" at ' + hits.join(', '));
});
test('nothing promises "nothing is uploaded"', () => {
  const hits = []; [['index.html', html], ['README.md', readme]].forEach(([n, t]) => { for (const m of t.matchAll(/nothing is uploaded/gi)) hits.push(n + ':' + lineOf(t, m.index)); });
  assert.deepStrictEqual(hits, [], 'found at ' + hits.join(', '));
  const sp = html.slice(html.indexOf('<section id="splash"')), p = /<p>([\s\S]*?)<\/p>/.exec(sp); assert(p, 'the splash paragraph was not found');
  assert(/this computer/.test(p[1]), 'the splash line does not say where the file goes (this computer)'); assert(!/Google Drive/.test(p[1]) || /\b(if|when|only)\b/.test(p[1]), 'the splash line names Google Drive without a condition');
});
test('the README says settings are in the data file, not the browser', () => {
  assert(!/localStorage/.test(readme), 'README mentions localStorage');
  const bad = readme.split(/(?<=\.)\s/).filter(s => /per browser|per machine|kept in the browser/i.test(s) && !/\bnothing\b|\bnot\b/i.test(s)); assert.deepStrictEqual(bad.map(s => s.slice(0, 60)), [], 'README says something is kept in the browser');
  // The only browser write allowed is the remembered Drive file (N41): a per-browser convenience, never a setting. Any other write fails.
  const writes = appJs.filter(f => (fs.readFileSync(path.join(appDir, f), 'utf8').match(/localStorage\.setItem\([^,]*/g) || []).some(c => !/LAST_KEY|awana-drive-last/.test(c))); assert.deepStrictEqual(writes, [], 'code writes localStorage: ' + writes.join(', '));
});
test('the release instructions require a live letter and carry over the playtest build letter', () => {
  const instructions = readme.slice(readme.indexOf('## Changing and deploying'));
  assert.match(instructions, /app-version` is the live release \(N\.N\.Nx, with a required letter/);
  assert.match(instructions, /append its `app-candidate-build` letter to `app-candidate` and set `app-version` to that full version/);
});
test('the retired plan index lists each archived plan and uses the changelog build date for 1.51.20', () => {
  const index = read('docs/retired/plans/README.md');
  const links = [...index.matchAll(/\]\(([^)]+\.md)\)/g)].map(match => match[1]).sort();
  const plans = fs.readdirSync(path.join(root, 'docs/retired/plans'), { recursive: true })
    .filter(file => file.endsWith('.md') && file !== 'README.md').sort();
  assert.deepStrictEqual(links, plans);
  const build = /^## 1\.51\.20 \(built (\d{4}-\d{2}-\d{2})/m.exec(read('CHANGELOG.md'))[1];
  const row = index.split('\n').find(line => line.includes('release-1-51-20-prep.md'));
  assert(row.includes(build + ' (built)'), 'use the release build date from CHANGELOG.md');
});
test('README and BACKLOG headers carry no release number', () => {
  const head = readme.split('\n').slice(0, 5).join('\n'); assert(!/\bapp \d+\.\d+/.test(head), 'README header has a release number'); assert(!/\bapp \d+\.\d+/.test(backlog.split('\n')[0]), 'BACKLOG line 1 has a release number');
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);

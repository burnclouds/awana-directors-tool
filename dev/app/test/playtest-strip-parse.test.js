// T4: with every "BEGIN PLAYTEST ... END PLAYTEST" block removed (as the live build does), each app script still parses.
// Catches a block whose braces are split across the markers. Parse only: nothing runs.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const dir = __dirname.replace(/[\\/]test$/, '');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }

const stripPlaytest = src => {
  const out = [];
  let on = false;
  for (const line of src.split('\n')) {
    if (/\/\/\s*BEGIN PLAYTEST\b/.test(line)) { on = true; continue; }
    if (/\/\/\s*END PLAYTEST\b/.test(line)) { on = false; continue; }
    if (!on) out.push(line);
  }
  return out.join('\n');
};

const files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && /BEGIN PLAYTEST/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
test('some app files carry PLAYTEST blocks to check', () => assert.ok(files.length >= 5, 'found ' + files.length));
files.forEach(f => {
  test(f + ': live text (PLAYTEST blocks removed) parses', () => {
    const live = stripPlaytest(fs.readFileSync(path.join(dir, f), 'utf8'));
    new vm.Script(live, { filename: f });
  });
});
test('the restore block: live text keeps the live backup path and no playtest text', () => {
  const live = stripPlaytest(fs.readFileSync(path.join(dir, 'app-season.js'), 'utf8'));
  assert.ok(live.includes("'The backup was downloaded. Check that it saved"), 'live restore path kept');
  assert.ok(!live.includes('The playtest backup saved'), 'playtest restore text removed');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

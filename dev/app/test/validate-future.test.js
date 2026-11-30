// N94: a sign-off or attendance mark dated after today is warned about on Validate (never an error, never counted in Statistics).
const assert = require('assert'), fs = require('fs'), path = require('path');
const Season = require('../season.js'), V = require('../validate.js');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const dir = path.join(__dirname, '..', '..', 'test-data'), file = fs.readdirSync(dir).find(f => /TEST.*\.json$/.test(f));
const fresh = () => Season.fromJson(fs.readFileSync(path.join(dir, file), 'utf8'));
const kidId = s => Object.keys(s.attendance[Object.keys(s.attendance).sort()[0]]).find(id => s.attendance[Object.keys(s.attendance).sort()[0]][id].a);

test('an attendance mark dated after today gives a warning with the date, and no error', () => {
  const s = fresh(), id = kidId(s);
  Season.setMark(s, '2099-01-05', id, 'a', true);
  const f = V.validate(Season.toJson(s), 'x.json', '2026-06-01').findings;
  const hit = f.find(x => x.level === 'warn' && /2099-01-05/.test(x.msg));
  assert.ok(hit, 'expected a warning naming the date');
  assert.strictEqual(f.filter(x => x.level === 'error' && /2099/.test(x.msg)).length, 0);
});
test('a sign-off dated after today gives a warning', () => {
  const s = fresh(), id = kidId(s);
  s.progress[id] = { common: { 'ZZ.1': '2099-03-01' } };
  const f = V.validate(Season.toJson(s), 'x.json', '2026-06-01').findings;
  assert.ok(f.some(x => x.level === 'warn' && /sign-off/.test(x.msg) && /2099-03-01/.test(x.msg)));
});
test('an awards night dated after today gives a warning', () => {
  const s = fresh(), id = kidId(s);
  s.awards['2099-02-02'] = { [id]: ['Some Award'] };
  const f = V.validate(Season.toJson(s), 'x.json', '2026-06-01').findings;
  assert.ok(f.some(x => x.level === 'warn' && /2099-02-02/.test(x.msg)));
});
test('no warning for dates on or before today', () => {
  const s = fresh();
  const f = V.validate(Season.toJson(s), 'x.json', '2099-12-31').findings;
  assert.strictEqual(f.filter(x => /after today/.test(x.msg)).length, 0);
});
test('without a today date the check is skipped (no clock read inside validate)', () => {
  const s = fresh(), id = kidId(s);
  Season.setMark(s, '2099-01-05', id, 'a', true);
  const f = V.validate(Season.toJson(s), 'x.json').findings;
  assert.strictEqual(f.filter(x => /after today/.test(x.msg)).length, 0);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

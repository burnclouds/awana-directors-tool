// N93 prerequisite: every person in the roster has a UUID once a file is opened; missing UUIDs are derived from the roster key and stored UUIDs are preserved.
// Invented TEST club only.
const assert = require('assert'), fs = require('fs'), path = require('path');
const Season = require('../season.js');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const dir = path.join(__dirname, '..', '..', 'test-data'), file = fs.readdirSync(dir).find(f => /TEST.*\.json$/.test(f));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test('an older file with no UUIDs gets one per person on open', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  Object.values(raw.roster.people).forEach(p => { delete p.uuid; });
  const s = Season.fromJson(JSON.stringify(raw));
  const ids = Object.values(s.roster.people).map(p => p.uuid);
  assert.ok(ids.length > 0, 'the test club has people');
  ids.forEach(u => assert.ok(UUID.test(u), 'a UUID: ' + u));
  assert.equal(new Set(ids).size, ids.length, 'every UUID is different');
});

function copyWithKey(key) {
  const s = Season.blank('2026-27');
  s.roster.people[key] = { pc: {}, v: {} };
  return s;
}

test('the same key gets the same UUID on repeat opens and in independent copies', () => {
  const key = '7000001_Test_Kid';
  const original = copyWithKey(key), copy = copyWithKey(key);
  copy.roster.people['7000002_Test_Kid'] = { pc: {}, v: {} };
  const open = data => Season.fromJson(Season.toJson(data)).roster.people[key].uuid;
  const uuid = open(original);
  assert.strictEqual(uuid, open(original));
  assert.strictEqual(uuid, open(copy));
  assert.notStrictEqual(uuid, Season.fromJson(Season.toJson(copy)).roster.people['7000002_Test_Kid'].uuid);
  assert.strictEqual(uuid, '2163e0a0-a7ac-50ac-8cc1-e0c7f1c414a8');
  assert.ok(!/test|kid/i.test(uuid));
});

test('a long Unicode key matches a reference UUID v5', () => {
  const key = '7000002_' + 'É'.repeat(30) + '_Kid';
  const s = Season.fromJson(Season.toJson(copyWithKey(key)));
  assert.strictEqual(s.roster.people[key].uuid, 'c653cb7b-9a64-5ed5-9c49-89715e050821');
});

test('a stored UUID is preserved through an open and save', () => {
  const key = '7000001_Test_Kid';
  const raw = copyWithKey(key);
  const uuid = '00000000-0000-4000-8000-000000000001';
  raw.roster.people[key].uuid = uuid;
  const s = Season.fromJson(Season.toJson(raw));
  assert.strictEqual(s.roster.people[key].uuid, uuid);
  assert.strictEqual(Season.fromJson(Season.toJson(s)).roster.people[key].uuid, uuid);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

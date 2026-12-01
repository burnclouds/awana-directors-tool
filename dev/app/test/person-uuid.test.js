// N93 prerequisite: every person in the roster has a UUID once a file is opened; it is random, unique, holds no name, and is kept when the file is opened again.
// Invented TEST club only.
const assert = require('assert'), fs = require('fs'), path = require('path');
const Season = require('../season.js');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const dir = path.join(__dirname, '..', '..', 'test-data'), file = fs.readdirSync(dir).find(f => /TEST.*\.json$/.test(f));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test('an older file with no UUIDs gets one per person on open', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  Object.values(raw.roster.people).forEach(p => { delete p.uuid; });
  const s = Season.fromJson(JSON.stringify(raw));
  const ids = Object.values(s.roster.people).map(p => p.uuid);
  assert.ok(ids.length > 0, 'the test club has people');
  ids.forEach(u => assert.ok(UUID.test(u), 'a UUID: ' + u));
  assert.equal(new Set(ids).size, ids.length, 'every UUID is different');
});

test('a person who already has a UUID keeps it', () => {
  const s = Season.fromJson(fs.readFileSync(path.join(dir, file), 'utf8'));
  const first = Object.fromEntries(Object.entries(s.roster.people).map(([id, p]) => [id, p.uuid]));
  const again = Season.fromJson(Season.toJson(s));
  Object.entries(again.roster.people).forEach(([id, p]) => assert.equal(p.uuid, first[id], id));
});

test('a UUID holds no name: it is not built from the person’s name or registration ID', () => {
  const s = Season.fromJson(fs.readFileSync(path.join(dir, file), 'utf8'));
  Object.entries(s.roster.people).forEach(([id, p]) => {
    assert.ok(!id.split('_').some(part => p.uuid.includes(part.toLowerCase()) && part.length > 3), 'no name part in the UUID');
  });
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

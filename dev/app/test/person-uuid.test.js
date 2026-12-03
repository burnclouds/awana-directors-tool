// N93 prerequisite: every person in the roster has a UUID once a file is opened; missing UUIDs are derived from the roster key and stored UUIDs are preserved.
// Invented TEST club only.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { createHmac } = require('crypto');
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

const open = data => Season.fromJson(Season.toJson(data));

test('a generated secret survives reopening and derives the same UUID in saved copies', () => {
  const key = '7000001_Test_Kid';
  const original = open(copyWithKey(key));
  const { uuidSecret } = original.config;
  const { uuid } = original.roster.people[key];
  assert.match(uuidSecret, /^[0-9a-f]{64}$/);
  assert.ok(!/test|kid/i.test(uuid));
  assert.strictEqual(open(original).config.uuidSecret, uuidSecret);

  const copy = open(original);
  delete copy.roster.people[key].uuid;
  copy.roster.people['7000002_Test_Kid'] = { pc: {}, v: {} };
  const reopened = open(copy);
  assert.strictEqual(reopened.config.uuidSecret, uuidSecret);
  assert.strictEqual(reopened.roster.people[key].uuid, uuid);
  assert.notStrictEqual(reopened.roster.people['7000002_Test_Kid'].uuid, uuid);
});

test('a different secret gives the same roster key a different UUID', () => {
  const key = '7000001_Test_Kid';
  const first = copyWithKey(key), second = copyWithKey(key);
  first.config.uuidSecret = 'a5'.repeat(32);
  second.config.uuidSecret = '5a'.repeat(32);
  assert.notStrictEqual(open(first).roster.people[key].uuid, open(second).roster.people[key].uuid);
});

test('short and long Unicode keys match the Node HMAC-SHA-1 reference', () => {
  const secret = '0123456789abcdef'.repeat(4);
  ['7000001_Test_Kid', '7000002_' + 'É'.repeat(30) + '_Kid'].forEach(key => {
    const raw = copyWithKey(key);
    raw.config.uuidSecret = secret;
    const digest = createHmac('sha1', Buffer.from(secret, 'hex')).update(key, 'utf8').digest('hex');
    const variant = ((parseInt(digest[16], 16) & 3) | 8).toString(16);
    const expected = [digest.slice(0, 8), digest.slice(8, 12), '5' + digest.slice(13, 16),
      variant + digest.slice(17, 20), digest.slice(20, 32)].join('-');
    assert.strictEqual(open(raw).roster.people[key].uuid, expected);
  });
});

test('creating the secret stays out of History even when the file already has entries', () => {
  const raw = copyWithKey('7000001_Test_Kid');
  const before = Season.snapshot(raw);
  raw.config.drivePinDays = 12;
  Season.record(raw, before);
  const opened = open(raw);
  assert.match(opened.config.uuidSecret, /^[0-9a-f]{64}$/);
  assert.deepStrictEqual(opened.history, raw.history);
  assert.deepStrictEqual(Season.diff(before, opened).filter(change => change.p[0] === 'config' && change.p[1] === 'uuidSecret'), []);
});

test('a stored UUID is preserved through an open and save', () => {
  const key = '7000001_Test_Kid';
  const raw = copyWithKey(key);
  const uuid = '00000000-0000-4000-8000-000000000001';
  raw.roster.people[key].uuid = uuid;
  const s = Season.fromJson(Season.toJson(raw));
  assert.strictEqual(s.roster.people[key].uuid, uuid);
  assert.strictEqual(s.config.uuidSecret, undefined);
  assert.strictEqual(Season.fromJson(Season.toJson(s)).roster.people[key].uuid, uuid);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

const assert = require('node:assert/strict');
const Season = require('../season.js');
const { fingerprint, compare, result } = require('../save-receipt.js');
const year = '2026-27';
const blank = () => Season.blank(year);
const text = data => JSON.stringify({ format: 'awana-season', year, ...data });
let passed = 0, failed = 0;

function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (err) { failed++; console.log('  FAIL ' + name + '\n       ' + err.message.split('\n')[0]); }
}

test('two folded edits increase the change count while the entry count stays fixed', () => {
  const s = blank();
  const edit = value => {
    const before = Season.snapshot(s);
    s.config.clubTitle = value;
    Season.record(s, before);
    return fingerprint(Season.toJson(s));
  };
  const first = edit('TEST Club A');
  const entries = s.history.length;
  const second = edit('TEST Club B');
  assert.equal(s.history.length, entries);
  assert.deepEqual(first, { ok: true, year, changes: 1 });
  assert.deepEqual(second, { ok: true, year, changes: 2 });
});

test('Undo and Redo each count as a recorded change', () => {
  const s = blank();
  const before = Season.snapshot(s);
  s.config.clubTitle = 'TEST Club';
  const { changes } = Season.record(s, before);
  for (const [prefix, reverse] of [['Undo', true], ['Redo', false]]) {
    const prior = Season.snapshot(s);
    Season.applyChanges(s, changes, reverse);
    Season.record(s, prior, { prefix, separate: true });
  }
  assert.deepEqual(s.history.slice(1).map(entry => entry.label.split(':')[0]), ['Undo', 'Redo']);
  assert.deepEqual(fingerprint(Season.toJson(s)), { ok: true, year, changes: 3 });
});

test('legacy files count raw History without applying upgrades', () => {
  const s = blank();
  const before = Season.snapshot(s);
  s.config.clubTitle = 'TEST Club';
  Season.record(s, before);
  s.version = 4;
  s.awards = { '2026-10-28': { test: ['SS Review Emblem - Yellow'] } };
  const raw = Season.toJson(s);
  assert.equal(fingerprint(raw).changes, 1);
  assert(Season.fromJson(raw).history.length > s.history.length);
});

test('BOM plus empty and absent History count as zero', () => {
  for (const raw of [text({}), text({ history: [] }), '\uFEFF' + Season.toJson(blank())]) {
    assert.deepEqual(fingerprint(raw), { ok: true, year, changes: 0 });
  }
});

test('malformed History gets a fixed error code', () => {
  for (const history of [null, {}, [null], [{}], [{ changes: null }], [{ changes: 'bad' }]]) {
    assert.deepEqual(fingerprint(text({ history })), { ok: false, reason: 'no-history' });
  }
});

test('empty, malformed, readable and wrong-format data are rejected', () => {
  for (const [raw, reason] of [
    ['\uFEFF  ', 'empty'], ['invalid', 'not-json'], [JSON.stringify(Season.readableCopy(blank())), 'readable-copy'],
    ['null', 'not-a-data-file'], [text({ format: 'test' }), 'not-a-data-file'], [text({ year: 'TEST club' }), 'not-a-data-file']
  ]) assert.deepEqual(fingerprint(raw), { ok: false, reason });
});

test('comparison checks the year first and distinguishes blank, equal, fewer and more', () => {
  const fp = (changes, value = year) => ({ ok: true, year: value, changes });
  const expected = fp(4);
  assert.equal(compare(expected, fp(4, '2025-26')), 'other-year');
  assert.equal(compare(expected, fp(4)), 'match');
  assert.equal(compare(expected, fp(2)), 'older');
  assert.equal(compare(expected, fp(6)), 'newer');
  assert.equal(compare(fp(0), fp(0)), 'blank-match');
  assert.match(result(expected, fp(2), '12:00').text, /2 fewer/);
  assert.match(result(expected, fp(6), '12:00').text, /2 more/);
  assert.match(result(expected, fp(0), '12:00').text, /no recorded changes/);
  assert.equal(result(expected, fp(6), '12:00').failed, true);
  assert.equal(result(expected, fp(4), '12:00').failed, false);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;

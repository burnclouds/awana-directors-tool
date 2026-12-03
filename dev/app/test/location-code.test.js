const assert = require('node:assert/strict'), test = require('node:test');
const { encode, decode, capture, translateView } = require('../location-code.js');
const uuid = '00000000-0000-4000-8000-000000000001';
const wire = (version, value) => version + '.' + Buffer.from(JSON.stringify(value)).toString('base64url');

test('reads issued AW1 date, alias and row payloads', () => {
  const date = 'AW1.eyJ0YWIiOiJhdHRlbmQiLCJ0YXJnZXQiOiJtYXJrcyIsInZpZXciOnsiZGF0ZSI6IjIwMjgtMDItMjkiLCJyb29tIjoiVCZUIEJveXMgKEdyb3VwIEEpIn19';
  assert.deepEqual(decode(' ' + date + '\n'), { tab: 'attend', target: 'marks', view: { date: '2028-02-29', room: 'T&T Boys (Group A)' } });
  assert.deepEqual(decode('AW1.eyJ0YWIiOiJyb3N0ZXIiLCJyb3ciOnsiaWQiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDEiLCJuIjo0fX0'), { tab: 'roster', row: { id: uuid, n: 4 } });
});

test('captures only portable view values', () => {
  const view = translateView({ room: 'Volunteers', date: '2026-11-18', person: 'TEST Child' }, true);
  const result = capture({ tab: 'attend', key: 'attend.room', view });
  assert.match(result.code, /^AW2\./);
  assert.deepEqual(decode(result.code), { tab: 'attend', key: 'attend.room', view: { room: 'r11', date: '2026-11-18' } });      // N97 D2: the night's date is allowed
  assert.deepEqual(result.omitted, ['person']);
});

test('round trips the registered table, row, column and split path', () => {
  const value = { tab: 'roster', key: 'roster.table', row: { id: uuid }, col: 2, path: [[], [0]], view: {} };
  assert.deepEqual(decode(encode(value)), value);
  assert.deepEqual(decode(encode({ ...value, key: 'rosterWrap', row: { n: 0 } })).row, { n: 0 });
});

test('N97: a repeated person is told apart by occurrence (row i), and only with an id', () => {
  const value = { tab: 'todo', key: 'todo.list', row: { id: uuid, i: 1 } };
  assert.deepEqual(decode(encode(value)).row, { id: uuid, i: 1 });
  assert.throws(() => encode({ tab: 'todo', key: 'todo.list', row: { i: 1 } }), /Unsupported/, 'occurrence alone is not a row');
  assert.throws(() => encode({ tab: 'todo', key: 'todo.list', row: { n: 0, i: 1 } }), /Unsupported/, 'occurrence with a position is not a row');
});

test('N97: a Person-tab code names its person by UUID and its sub-tab by enum; nothing else on other tabs', () => {
  const value = { tab: 'person', key: 'person.record', subject: uuid, path: [0, 2], view: { sub: 'registration' } };
  assert.deepEqual(decode(encode(value)), value);
  assert.throws(() => encode({ tab: 'roster', subject: uuid }), /Unsupported/, 'a subject only belongs to the Person tab');
  assert.throws(() => encode({ tab: 'person', subject: 'Joyce Katelyn' }), /Unsupported/, 'a name is not a subject');
  assert.throws(() => encode({ tab: 'person', subject: uuid, view: { sub: 'Katelyn' } }), /Unsupported/, 'a free-text sub is refused');
});

test('rejects unsupported values on both encode and decode', () => {
  const base = { tab: 'roster', key: 'roster.table' };
  const invalid = [
    { ...base, tab: 'attend' }, { ...base, key: 'TEST Child' }, { ...base, key: 'unregistered' },
    { ...base, target: 'marks' }, { ...base, row: { id: uuid, n: 0 } },
    { ...base, row: { n: 0, extra: 'TEST' } }, { ...base, row: { id: 'TEST Child' } },
    { ...base, row: { n: '0' } }, { ...base, col: 1 }, { tab: 'roster', row: { n: 0 } },
    { ...base, row: { n: 0 }, col: '1' }, { ...base, path: [-1] }, { ...base, path: [1000] },
    { ...base, path: [0.5] }, { ...base, path: ['0'] }, { ...base, path: [[], [0]] },
    { ...base, row: { n: 0 }, path: [[0], { n: 1 }] }, { ...base, path: Array(17).fill(0) },
    { ...base, path: '0,1' },
    { tab: 'attend', view: { date: '2026-02-30' } }, { tab: 'attend', view: { date: 'Katelyn Joyce' } }, { tab: 'attend', view: { room: '555-0100' } },
    { tab: 'attend', view: { room: 'Volunteers' } }, { tab: 'reports', view: { group: 'Cubbies' } },
    { tab: 'reports', view: { room: 'T&T Boys (Group A)' } },
    { tab: 'reports', view: { report: 'test@example.invalid' } }, { tab: 'reports', view: { quarter: { value: 'Q1' } } }
  ];
  for (const value of invalid) {
    assert.throws(() => encode(value), JSON.stringify(value));
    assert.throws(() => decode(wire('AW2', value)), JSON.stringify(value));
  }
  for (const code of ['AW2.abc', 'AW1.abc!', 'AW1.' + 'a'.repeat(421), 'AW2.' + 'a'.repeat(513)]) assert.throws(() => decode(code));
  const duplicate = '{"tab":"test@example.invalid","tab":"roster"}';
  assert.throws(() => decode('AW2.' + Buffer.from(duplicate).toString('base64url')));
  assert.throws(() => decode(wire('AW1', { tab: 'attend', view: { date: '2026-02-29' } })));
});

test('rejects an oversized code with otherwise allowed fields', () => {
  const value = {
    tab: 'reports', key: 'coverEmergencyChoices', row: { id: uuid }, col: 999,
    path: [Array(16).fill(999), Array(16).fill(999)],
    view: { report: 'progressSheets', quarter: 'Q4', group: 'g02', room: 'r07',
      order: 'colorLast', books: 'current', blanks: '20', noBook: 'yes', lessons: 'yes' }
  };
  assert.throws(() => encode(value), /too long/);
  assert.throws(() => decode(wire('AW2', value)));
});

test('carries source-enumerated report and statistics filters', () => {
  for (const value of [{ tab: 'reports', view: { report: 'clubCalendar', lessons: 'yes' } },
    { tab: 'stats', view: { sub: 'progress', frame: 'all' } }]) assert.deepEqual(decode(encode(value)), value);
});

test('translates report labels locally and omits an unknown class', () => {
  const display = { group: 'T&T', room: 'T&T Boys (Group A)' };
  const result = capture({ tab: 'reports', view: translateView(display, true) });
  const { view } = decode(result.code);
  assert.deepEqual(view, { group: 'g04', room: 'r07' });
  assert.deepEqual(translateView(view, false), display);
  const unknown = capture({ tab: 'attend', view: translateView({ room: 'TEST Class' }, true) });
  assert.deepEqual(decode(unknown.code).view, {});
  assert.deepEqual(unknown.omitted, ['room']);
});

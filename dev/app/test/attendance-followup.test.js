const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Season = require('../season.js');
const Model = require('../model.js');
const Followup = require('../attendance-followup.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (err) { failed++; console.log('  FAIL ' + name + '\n       ' + err.message.split('\n')[0]); }
}

const week = [
  '2026-09-02', '2026-09-09', '2026-09-16', '2026-09-23', '2026-09-30', '2026-10-07',
  '2026-10-14', '2026-10-21', '2026-10-28', '2026-11-04', '2026-11-11', '2026-11-18'
];
const [first, miss1, cancelled, holiday, event, other, miss2, adult, closure, miss3, today, future] = week;
const noClub = '2026-09-25', offCalendar = '2026-10-09';
const kid = n => 'TEST-K' + n;
const person = (n, joined = first) => ({ id: kid(n), joined });
const night = (Date, props) => ({ Date, Type: 'Club night', Quarter: 'Q1', ...props });

function setup() {
  const season = Season.blank('2026-27'), calRows = week.map(date => night(date));
  Object.assign(calRows[2], { 'No Club': '1', Cancelled: 'TEST reason' });
  calRows[3].Holiday = 'Easter week';
  calRows[4].Type = 'Event';
  Object.assign(calRows[8], { 'No Club': '1', Cancelled: 'TEST closure', 'Recorded Night': '0' });
  calRows.push(night(noClub, { 'No Club': '1', Holiday: 'TEST break' }));
  calRows.unshift(night(cancelled, { Type: 'Event' }), night(miss1, { 'No Club': '1', Cancelled: 'TEST duplicate' }));
  // The applied calendar must replace whatever calendar the season object carries.
  season.calendar = [night(future)];
  for (let n = 1; n <= 9; n++) {
    season.roster.people[kid(n)] = { pc: { [Model.C.FIRST]: 'TEST Name ' + n }, v: {} };
  }
  season.roster.people['TEST-V1'] = { pc: { [Model.C.ROOM]: 'Volunteers' }, v: {} };
  const mark = (date, id, type = 'a') => Season.setMark(season, date, id, type, true);
  for (const date of [first, miss1, cancelled, holiday, event, offCalendar, miss2, closure, miss3, today, future]) mark(date, kid(1));
  mark(first, kid(2));
  mark(miss3, kid(2), 'h');
  mark(first, kid(3));
  mark(miss3, kid(3));
  mark(other, kid(6));
  mark(adult, 'TEST-V1');
  mark(first, kid(5));
  mark(miss1, kid(8));
  const options = { room: 'TEST Sparks A', people: [person(1), person(2), person(3), person(4, ''), person(5, '2026-10-01')],
    from: '2026-08-01', through: future, today };
  return { season, calRows, options, preview: extra => Followup.preview(season, calRows, { ...options, ...extra }) };
}

test('uses applied calendar and class Present marks and labels exclusions once per date', () => {
  const { preview } = setup();
  const out = preview({ isChild: id => id !== 'TEST-V1' });
  assert.deepEqual([out.from, out.through], [first, '2026-11-10']);
  assert.deepEqual(out.nights, [
    [first, ''], [miss1, ''], [cancelled, 'cancelled'], [holiday, 'holiday'], [noClub, 'no-club'],
    [event, 'event'], [other, 'not-entered'], [offCalendar, 'not-held'], [miss2, ''], [adult, 'not-held'],
    [closure, 'closure'], [miss3, ''], [today, 'tonight'], [future, 'future']
  ].map(([date, reason]) => ({ date, counted: !reason, reason })));
  const classB = preview({ room: 'TEST Sparks B', people: [person(6)] });
  assert.deepEqual(classB.nights.filter(n => n.counted).map(n => n.date), [other]);
  assert.equal(classB.nights.find(n => n.date === adult).reason, 'not-held');
});

test('counts a closed row explicitly marked held and keeps the first non-event closure', () => {
  const { calRows, preview } = setup();
  calRows.push(night(cancelled, { 'No Club': '1', 'Recorded Night': '0' }),
    night(event, { 'No Club': '1', 'Recorded Night': '1' }));
  const out = preview();
  assert.deepEqual(out.nights.find(n => n.date === event), { date: event, counted: true, reason: '' });
  assert.equal(out.nights.find(n => n.date === cancelled).reason, 'cancelled');
});

test('counts the trailing run across skipped dates and stops at a return', () => {
  const { preview } = setup();
  const out = preview();
  assert.deepEqual(out.listed, [kid(2), kid(5)].map(id => ({
    id, missed: 3, since: miss1, lastPresent: first, counted: 4, joinedFrom: first
  })));
  assert.equal(out.belowThreshold, 2);
  assert.deepEqual(out.unknownJoin, [kid(4)]);
});

test('uses late joining, earlier Present and valid Present with missing or invalid joining dates', () => {
  const { preview } = setup();
  const out = preview({ threshold: 2, people: [
    person(1), person(4, ''), person(5, ''), person(7, '2026-10-12'), person(8, '2026-02-30'), person(9, 'bad')
  ] });
  assert.deepEqual(out.listed, [
    { id: kid(5), missed: 3, since: miss1, lastPresent: first, counted: 4, joinedFrom: first },
    { id: kid(7), missed: 2, since: miss2, lastPresent: '', counted: 2, joinedFrom: '2026-10-12' },
    { id: kid(8), missed: 2, since: miss2, lastPresent: miss1, counted: 3, joinedFrom: miss1 }
  ]);
  assert.deepEqual(out.unknownJoin, [kid(4), kid(9)]);
  assert.equal(out.belowThreshold, 1);
});

test('excludes carried dates and their Present evidence', () => {
  const { season, preview } = setup();
  season.config.carriedThrough = first;
  const out = preview();
  assert.equal(out.from, '2026-09-03');
  assert(out.nights.every(n => n.date > first));
  assert.deepEqual(out.listed, [{ id: kid(2), missed: 3, since: miss1, lastPresent: '', counted: 3, joinedFrom: first }]);
  assert.deepEqual(out.unknownJoin, [kid(4)]);
});

test('handles threshold and date bounds and safely returns empty for unavailable ranges', () => {
  const { preview, season, options } = setup();
  assert.equal(preview({ threshold: 6 }).listed.length, 0);
  assert.deepEqual(preview({ threshold: 1 }), preview());
  assert.equal(preview({ from: miss2, through: miss3, threshold: 2 }).listed[0].counted, 2);
  assert.equal(preview({ through: miss2, threshold: 2 }).listed[0].lastPresent, first);
  assert.equal(preview({ through: miss3 }).nights.at(-1).date, miss3);
  const empty = { from: '', through: '', nights: [], listed: [], belowThreshold: 0, unknownJoin: [] };
  for (const extra of [{ from: miss3, through: miss2 }, { from: today }, { through: '2026-02-30' }, { today: '' }]) {
    assert.deepEqual(preview(extra), empty);
  }
  assert.deepEqual(Followup.preview(season, [], options), empty);
  assert.deepEqual(Followup.preview(null, [], options), empty);
});

test('keeps inputs and serialized season unchanged and emits no names or calendar notes', () => {
  const { season, calRows, options, preview } = setup();
  const input = JSON.stringify({ season, calRows, options }), file = Season.toJson(season);
  assert.doesNotMatch(JSON.stringify(preview()), /TEST Name|TEST reason|TEST closure|TEST break/);
  assert.equal(JSON.stringify({ season, calRows, options }), input);
  assert.equal(Season.toJson(season), file);
});

test('preview modules contain no persistence, messaging, transport or edit calls', () => {
  const forbidden = ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'caches', 'fetch(', 'XMLHttpRequest',
    'sendBeacon', 'WebSocket', 'navigator.clipboard', 'mailto:', 'sms:', 'tel:', 'pushState', 'replaceState', 'location.hash',
    'location.search', 'App.changed', 'commitScope', 'touchSeason', 'Season.set', 'addFlag', 'App.showTab'];
  const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  for (const file of ['attendance-followup.js', 'app-attendance-followup.js']) {
    for (const word of forbidden) assert(!read(file).includes(word), file + ' includes ' + word);
  }
  assert.doesNotMatch(read('attendance-followup.js'), /fullName|Model\.C|x_FirstSeen/);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;

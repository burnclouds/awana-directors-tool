// N87 substitute packets, using an invented TEST roster.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const Model = require('../model.js'), Season = require('../season.js'), Calendar = require('../calendar.js');
const Reports = require('../reports.js');
require('../reports-season.js');

const room = 'Sparks A', puggles = 'Puggles', night = '2026-11-11', today = '2026-11-26';
const include = { notes: true, notesEvery: false, attendance: true, progress: true, emergency: [] };
function fixture() {
  const season = Season.blank('2026-27'), { C, X } = Model;
  for (const [id, name, assigned, active, team] of [
    ['TEST-A', 'TEST Assigned', room, '1', 'Blue'], ['TEST-B', 'TEST Default', room, '1', 'Red'],
    ['TEST-P', 'TEST Puggle', puggles, '1', ''],
    ['TEST-I', 'TEST Inactive', 'Sparks B', '0', 'Green']
  ]) {
    season.roster.people[id] = { pc: { [C.FIRST]: name, [C.LAST]: 'Sample', [C.ROOM]: assigned }, v: { [X.ACTIVE]: active } };
    if (team) season.roster.people[id].v['team:Q2'] = team;
  }
  season.roster.pcAsOf = '2026-11-01';
  const dates = Array.from({ length: 15 }, (_, i) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10));
  season.calendar = dates.map(Date => ({ Date, Quarter: 'Q2' })).concat({ Date: '2027-01-06', Quarter: 'Q3' });
  season.handbooks['TEST-A'] = 'WR';
  season.progress['TEST-I'] = { HG: { 'RJ1.1': '2026-10-28' } };
  return { season, master: Model.fromRoster(season.roster), calendar: season.calendar, today,
    settings: { quarter: 'Q2', club: 'TEST Club', dates: '' }, opts: { room } };
}
const items = (ctx, room, additions = {}, first = true) =>
  Reports.coverItems({ master: ctx.master, room, include: { ...include, ...additions }, first });
const ids = list => list.map(i => i.report);
const render = (ctx, room, additions, first, format) =>
  Reports.runBundle(ctx, { items: items(ctx, room, additions, first) }, 'Q2', format);
const sheets = html => html.match(/<section\b[^>]*>[\s\S]*?<\/section>/g) || [];
const blank = html => html.includes('data-blank-form="true"');
const sections = (ctx, room, id) => {
  let result;
  render(ctx, room, {}, true, (html, report, item) => {
    assert.equal(item.room, room);
    if (report === id) result = sheets(html);
    return html;
  });
  return result;
};
const digest = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

function sparksAttendanceFixture() {
  const ctx = fixture(), { season, calendar } = ctx;
  for (const { Date: date } of calendar.slice(0, season.config.blueJewelWeeks[0])) {
    Season.setMark(season, date, 'TEST-A', 'a', true, 'Sparks');
  }
  assert.ok(Season.sparkJewels(season, 'TEST-A', calendar).some(j => j.book === 'WR' && !j.override));
  return ctx;
}

function ordinary(ctx) {
  const custom = [{ name: 'TEST custom', items: [{ report: 'attendance', room }, { report: 'progressSheets', room, books: 'current' }] }];
  return [
    Reports.LIST.map(r => r.id), Reports.DEFAULT_BUNDLES(), Reports.bundlesOf({ config: { bundles: custom } }),
    ...['attendance', 'progressSheets'].map(id => Reports.LIST.find(r => r.id === id).render(ctx)),
    Reports.runBundle(ctx, custom[0], 'Q2')
  ].map(digest);
}
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (error) { failed++; console.log('  FAIL ' + name + '\n       ' + error.message.split('\n')[0]); }
}

test('items stay in packet order, with emergency opt-in isolated by class', () => {
  const ctx = fixture(), additions = { emergency: [room, 'Sparks B'] };
  assert.deepEqual(ids(items(ctx, room)), ['noteSheets', 'attendance', 'progressSheets']);
  assert.deepEqual(ids(items(ctx, room, additions)), ['noteSheets', 'attendance', 'binderClass', 'progressSheets']);
  assert.deepEqual(ids(items(ctx, 'Sparks B', additions)), ['noteSheets', 'attendance', 'progressSheets']);
  assert.deepEqual(ids(items(ctx, puggles, additions, false)), ['attendance']);
  const html = render(ctx, room, additions);
  assert.match(html, /Planning Center data as of 2026-11-01/);
  assert.doesNotMatch(html, /Volunteer Contact List|No Photos Please|TEST Puggle/);
});

test('coaches notes cover the whole quarter and can repeat in later packets', () => {
  const ctx = fixture();
  const notes = sections(ctx, room, 'noteSheets');
  assert.equal(notes.length, 2);
  const html = notes.join('');
  for (const row of Calendar.nights(ctx.calendar, 'Q2')) assert.ok(html.includes('<b>' + Calendar.short(row.Date) + '</b>'));
  assert.doesNotMatch(html, /<b>1\/6<\/b>|TEST Assigned/);
  assert.deepEqual(ids(items(ctx, room, {}, false)), ['attendance', 'progressSheets']);
  assert.equal(items(ctx, room, { notesEvery: true }, false)[0].report, 'noteSheets');
  assert.ok(!ids(items(ctx, room, { notes: false, notesEvery: true }, false)).includes('noteSheets'));
});

test('an empty class gets a 20-row blank attendance form and three blank progress forms', () => {
  const ctx = fixture(), empty = 'Sparks B';
  const [attendance] = sections(ctx, empty, 'attendance');
  assert.ok(blank(attendance));
  assert.match(attendance, /Sparks B — Q2 Attendance/);
  assert.match(attendance, /Printed 11\/26\/26/);
  assert.match(attendance, /<th[^>]*>11\/11<\/th>/);
  assert.equal((attendance.match(/<td class="num">\d+<\/td>/g) || []).length, 20);
  assert.equal((attendance.match(/<td class="name"><\/td><td class="teamcol"><\/td>/g) || []).length, 20);
  const progress = sections(ctx, empty, 'progressSheets');
  assert.equal(progress.length, 3);
  progress.forEach(page => {
    assert.ok(blank(page));
    assert.match(page, /______________ — Sparks B · 2026-27/);
    assert.match(page, /Book: <b>________<\/b>/);
    assert.match(page, /Printed 11\/26\/26/);
    assert.doesNotMatch(page, /EARNED|<span class="dt">[^<]+/);
  });
  assert.doesNotMatch(attendance + progress.join(''), /TEST Inactive|TEST-I|10\/28\/26|team-Green|10003/);
});

test('roster-only attendance stays filled and book choices alone leave progress forms blank', () => {
  const ctx = fixture();
  const [attendance] = sections(ctx, room, 'attendance');
  assert.ok(!blank(attendance));
  assert.match(attendance, /TEST Assigned/);
  assert.match(attendance, /TEST Default/);
  assert.doesNotMatch(attendance, /10003/);
  const progress = sections(ctx, room, 'progressSheets');
  assert.equal(progress.length, 2);
  assert.ok(progress.every(blank));
  assert.doesNotMatch(progress.join(''), /TEST Assigned|TEST Default|Wingrunner|Hangglider/);
});

test('only visible progress for the selected book fills a page, including a no-date sign-off', () => {
  const ctx = fixture(), { season } = ctx;
  season.progress['TEST-A'] = { HG: { 'RJ1.1': night } };
  assert.ok(sections(ctx, room, 'progressSheets').every(blank));
  Season.markSignsNoDate(season, 'TEST-A', 'WR', ['RJ1.1'], night);
  const progress = sections(ctx, room, 'progressSheets');
  assert.deepEqual(progress.map(blank), [false, true]);
  assert.match(progress[0], /TEST Assigned.*Book: <b>Wingrunner<\/b>/);
  assert.match(progress[0], /<span class="dt">✓<\/span>/);
  assert.doesNotMatch(progress[0], /11\/11\/26/);
  assert.doesNotMatch(progress[1], /TEST Default|TEST-B/);
});

test('attendance that earns a Blue Jewel leaves the Sparks progress form blank and unnamed', () => {
  const [progress] = sections(sparksAttendanceFixture(), room, 'progressSheets');
  assert.ok(blank(progress));
  assert.doesNotMatch(progress, /TEST Assigned|TEST-A/);
});

test('one Wings sign-off fills the same Sparks child’s progress sheet', () => {
  const ctx = sparksAttendanceFixture();
  Season.setProgress(ctx.season, 'TEST-A', 'WR', 'RJ1.1', night);
  const progress = sections(ctx, room, 'progressSheets');
  assert.deepEqual(progress.map(blank), [false, true]);
  assert.match(progress[0], /TEST Assigned.*Book: <b>Wingrunner<\/b>/);
  assert.match(progress[0], /<span class="dt">11\/11\/26<\/span>/);
});

test('received and hand-given dates alone leave current-book progress forms blank', () => {
  const ctx = fixture(), { season } = ctx;
  season.received['TEST-A'] = { WR: night };
  Season.setGiven(season, 'TEST-B', 'HG Red Jewel 2', night);
  const progress = sections(ctx, room, 'progressSheets');
  assert.deepEqual(progress.map(blank), [true, true]);
  assert.doesNotMatch(progress.join(''), /TEST Assigned|TEST Default|11\/11\/26/);
});

test('Puggles get attendance with or without students and never a progress page or notice', () => {
  const ctx = fixture();
  for (const populated of [true, false]) {
    assert.deepEqual(ids(items(ctx, puggles)), ['noteSheets', 'attendance']);
    const html = render(ctx, puggles);
    assert.equal(blank(sections(ctx, puggles, 'attendance')[0]), !populated);
    assert.doesNotMatch(html, /progress|<span class="rot">/i);
    ctx.master.people.find(p => p[Model.X.ID] === 'TEST-P')[Model.X.ACTIVE] = '0';
  }
});

test('packet counts match rendered sheet counts including mixed and empty progress', () => {
  const ctx = fixture();
  Season.setProgress(ctx.season, 'TEST-A', 'WR', 'RJ1.1', night);
  const context = { ...ctx, quarter: 'Q2' };
  for (const r of [room, 'Sparks B', puggles]) {
    for (const first of [true, false]) {
      const includeEmergency = { emergency: [room, puggles] };
      const total = items(ctx, r, includeEmergency, first).reduce((n, item) => n + Reports.coverPageCount(context, item), 0);
      assert.equal(sheets(render(ctx, r, includeEmergency, first)).length, total);
    }
  }
});

test('report IDs, default and custom bundles, and ordinary output match the pre-N87 checkpoint', () => {
  assert.deepEqual(ordinary(fixture()), [
    'af82d609a0afbef7b943e747fc4852e0a0ce32f2cc97ca5c893210dc01322b83',
    '579106f83d88b7024d79ef92bb12e88c868e50dcea72362727b80dd3587030f6',
    '26bd63b3598842d3ab96dac26ae59865d3d5e745f461dc4e42adddeadf54a3e9',
    'a2899bb14bf7e8b15e6c16edfe7e286bd8293e06968a8ef261fe9c4bad7e3d99',
    'cc4a8d9bce44048168ad7da269f92eafc0f9c7ffbf30168cae16649f821fb379',
    '8a1019a77464173d52fbff7098b1998a74e9a9d335b850ffd46101ecaec773df'
  ]);
});
console.log(passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;

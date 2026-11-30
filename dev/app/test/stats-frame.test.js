// N94: the Statistics time-frame filter (frameDates, inFrame, and compute with a frame), on the invented test club.
const assert = require('assert'), fs = require('fs'), path = require('path');
const Season = require('../season.js'), M = require('../model.js'), Stats = require('../stats.js');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const dir = path.join(__dirname, '..', '..', 'test-data'), file = fs.readdirSync(dir).find(f => /TEST.*\.json$/.test(f));
const load = () => { const s = Season.fromJson(fs.readFileSync(path.join(dir, file), 'utf8')); return { season: s, master: M.fromRoster(s.roster), calendar: s.calendar }; };
const ctx = load();
const counted = Season.counted(ctx.calendar), all = Object.keys(counted).sort();
const last = all[all.length - 1], first = all[0];

test('year frame: from the first counted night, to today', () => {
  const f = Stats.frameDates('year', ctx.calendar, '2099-01-01');
  assert.strictEqual(f.from, first); assert.strictEqual(f.to, '2099-01-01'); assert.strictEqual(f.label, 'Club year to date');
});
test('all frame: no lower limit, to today (future nights never in a frame)', () => {
  const f = Stats.frameDates('all', ctx.calendar, last);
  assert.strictEqual(f.from, null); assert.strictEqual(f.to, last); assert.strictEqual(f.label, 'All time to date');
});
test('points: each child\'s four quarters add up to the year to date, and the year is not framed', () => {
  const frame = Stats.frameDates('quarter', ctx.calendar, last);
  const a = Stats.compute({ master: ctx.master, season: ctx.season, calendar: ctx.calendar });
  const b = Stats.compute({ master: ctx.master, season: ctx.season, calendar: ctx.calendar, frame });
  assert.ok(a.points.length > 0, 'the test club has points');
  a.points.forEach(r => assert.strictEqual(r.Q1 + r.Q2 + r.Q3 + r.Q4, r.count, r.name));
  assert.deepStrictEqual(b.points.map(r => r.count), a.points.map(r => r.count), 'points ignore the time frame');
});
test('quarter frame: from the first counted night of the latest quarter on or before today', () => {
  const lastHeld = Season.heldNights(ctx.season, ctx.calendar).slice(-1)[0], qq = counted[lastHeld], f = Stats.frameDates('quarter', ctx.calendar, lastHeld);
  assert.strictEqual(f.from, all.find(d => counted[d] === qq)); assert.strictEqual(f.to, lastHeld); assert.strictEqual(f.label, 'This quarter');
});
test('no club night held yet: from is null for quarter and year (the screen says so)', () => {
  assert.strictEqual(Stats.frameDates('year', ctx.calendar, '1900-01-01').from, null);
  assert.strictEqual(Stats.frameDates('quarter', ctx.calendar, '1900-01-01').from, null);
});
test('an empty or missing calendar gives no frame dates and no error', () => {
  assert.strictEqual(Stats.frameDates('year', [], '2026-01-01').from, null);
  assert.strictEqual(Stats.frameDates('quarter', null, '2026-01-01').from, null);
});
test('a future-dated calendar row is never in a frame', () => {
  const rows = ctx.calendar.concat([{ Date: '2099-12-01', Quarter: 'Q9', Theme: 'future' }]);
  assert.ok(!Stats.inFrame(rows, Stats.frameDates('all', rows, last)).some(r => r.Date === '2099-12-01'));
});
test('a row whose date is not YYYY-MM-DD is dropped by inFrame', () => {
  assert.strictEqual(Stats.inFrame([{ Date: '2026-9-5' }, { Date: 'soon' }], { from: null, to: '2099-01-01' }).length, 0);
});
test('regression: the year frame on today gives the same whole-season figures as no frame', () => {
  const none = Stats.compute({ master: ctx.master, season: ctx.season, calendar: ctx.calendar });
  const year = Stats.compute({ master: ctx.master, season: ctx.season, calendar: ctx.calendar, frame: Stats.frameDates('year', ctx.calendar, last) });
  assert.strictEqual(year.club.nights, none.club.nights);
  assert.strictEqual(year.club.average, none.club.average);
  assert.deepStrictEqual(year.kids.top.map(r => [r.id, r.count]), none.kids.top.map(r => [r.id, r.count]));
  const nightsOf = rows => rows.map(r => r.id + ':' + r.nights).sort();
  assert.deepStrictEqual(nightsOf(year.pace), nightsOf(none.pace));
  // the only intended change: awards recorded by hand (no date) leave the year frame, so awards can only go down
  const byId = rows => new Map(rows.map(r => [r.id, r.count]));
  const before = byId(none.achievers), after = byId(year.achievers);
  after.forEach((c, id) => assert.ok(c <= before.get(id), id + ' gained awards under the year frame'));
});
test('quarter frame counts only the nights in that quarter', () => {
  const lastHeld = Season.heldNights(ctx.season, ctx.calendar).slice(-1)[0];
  const f = Stats.frameDates('quarter', ctx.calendar, lastHeld);
  const r = Stats.compute({ master: ctx.master, season: ctx.season, calendar: ctx.calendar, frame: f });
  const held = Season.heldNights(ctx.season, ctx.calendar);
  const inQ = held.filter(d => counted[d] === counted[lastHeld] && d <= lastHeld);
  assert.ok(inQ.length > 0, 'the test club has held nights in its latest quarter');
  assert.strictEqual(r.club.nights, inQ.length);
});
test('an empty frame (no nights yet) gives the no-nights result, not NaN', () => {
  const f = Stats.frameDates('quarter', ctx.calendar, '1900-01-01');
  const r = Stats.compute({ master: ctx.master, season: ctx.season, calendar: ctx.calendar, frame: f });
  assert.strictEqual(r.club.nights, 0); assert.strictEqual(r.club.last, null);
});
test('Progress sections: sign-offs outside the frame are not counted; inside it they are', () => {
  const s = load(), master = s.master;
  const whole = Stats.compute({ master, season: s.season, calendar: s.calendar });
  const pick = whole.pace[0];
  assert.ok(pick, 'the test club has a Sparks child with enough nights for pace');
  const lastHeld = Season.heldNights(s.season, s.calendar).slice(-1)[0];
  // two sign-offs on the child: one in the frame (the last held night), one dated in 2099 (after today)
  s.season.progress[pick.id] = { common: { 'ZZ.1': lastHeld, 'ZZ.2': '2099-03-01' } };
  const frame = Stats.frameDates('year', s.calendar, lastHeld);
  const row = id => Stats.compute({ master, season: s.season, calendar: s.calendar, frame: id }).pace.find(x => x.id === pick.id);
  assert.strictEqual(Stats.compute({ master, season: s.season, calendar: s.calendar }).pace.find(x => x.id === pick.id).sections, 2, 'no frame counts both');
  assert.strictEqual(row(frame).sections, 1, 'the year frame to today leaves out the 2099 sign-off');
});

test('undated awards (given with no date): counted in no frame and in All time to date, not in This quarter or the club year', () => {
  // Find a child and an award on the group's list that they have not earned, so adding a no-date award is visible in the count.
  const base = load();
  const countFor = (s, id, frame) => { const r = Stats.compute({ master: s.master, season: s.season, calendar: s.calendar, frame }); const row = r.achievers.find(x => x.id === id); return row ? row.count : 0; };
  const lastHeld = Season.heldNights(base.season, base.calendar).slice(-1)[0];
  const frames = { year: Stats.frameDates('year', base.calendar, lastHeld), quarter: Stats.frameDates('quarter', base.calendar, lastHeld), all: Stats.frameDates('all', base.calendar, lastHeld) };
  // the first active child, and the first award on their group's list that the child has not earned yet (and that is not one everyone gets)
  let found = null;
  for (const p of base.master.people.filter(p => M.isClubber(p) && M.isActive(p)) ) {
    const id = p[M.X.ID], g = M.groupOf(M.room(p)), excl = ((base.season.config.exclude || {})[g] || []);
    const earned = new Set(Season.earnedAwards(base.season, id, g, base.calendar).map(r => r.award));
    const award = (base.season.config.awardLists[g] || []).find(a => !excl.includes(a) && !earned.has(a));
    if (award) { found = { id, award }; break; }
  }
  assert.ok(found, 'a child and an award to test with');
  // handed over, date unknown: given is stored as the day the box was ticked, and the award is listed in givenNoDate (as Season.setGiven with noDate does)
  const withAward = () => { const s = load(); s.season.given[found.id] = Object.assign({}, s.season.given[found.id], { [found.award]: lastHeld }); s.season.givenNoDate = Object.assign({}, s.season.givenNoDate, { [found.id]: [found.award] }); return s; };
  const base0 = countFor(load(), found.id, undefined);
  // the child may already hold undated awards: the framed counts leave all of those out, so the expected framed count drops them too
  const person = base.master.people.find(p => p[M.X.ID] === found.id), g = M.groupOf(M.room(person)), excl = ((base.season.config.exclude || {})[g] || []);
  const undatedBefore = Season.earnedAwards(base.season, found.id, g, base.calendar).filter(r => !r.earned && !excl.includes(r.award)).length;
  assert.strictEqual(countFor(withAward(), found.id, undefined), base0 + 1, 'no frame counts the undated award');
  assert.strictEqual(countFor(withAward(), found.id, frames.all), base0 + 1, 'All time to date counts it');
  assert.strictEqual(countFor(withAward(), found.id, frames.year), base0 - undatedBefore, 'Club year to date leaves it out');
  assert.strictEqual(countFor(withAward(), found.id, frames.quarter), base0 - undatedBefore, 'This quarter leaves it out');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);

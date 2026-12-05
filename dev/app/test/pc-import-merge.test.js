// Usage: node test/pc-import-merge.test.js [<export.csv>] [<calendar.csv> [<rotation.csv>]]
// With no arguments, uses the invented TEST export.
const fs = require('fs'), path = require('path');
const { isDeepStrictEqual } = require('node:util');
const Csv = require('../csv.js'), M = require('../model.js');
const { C, X } = M;
const file = process.argv[2] || path.join(__dirname, '..', '..', 'test-data', '20261028 -- demo-club-2026-27 TEST.csv');
let passed = 0;

class CheckFailure extends Error {}
function check(condition, label) {
  if (!condition) throw new CheckFailure(label || 'check ' + (passed + 1));
  passed++;
}
function equal(actual, expected, label) {
  check(actual === expected, label);
}
function same(actual, expected, label) {
  check(isDeepStrictEqual(actual, expected), label);
}

function run() {
  const text = fs.readFileSync(file, 'utf8');
  const today = '2026-10-28';

  // CSV round-trip incl. quotes, commas, newlines, BOM
  const tricky = [['a', 'b,c', 'd"e', 'f\ng'], ['', ' x ', '', '1']];
  same(Csv.parse(Csv.serialize(tricky)), tricky);

  // Load: one person per data row, IDs unique, header preserved
  const rows = Csv.parse(text).filter(r => r.some(c => c !== '')).length - 1;
  const m = M.loadMaster(text, today);
  equal(m.people.length, rows);
  equal(new Set(m.people.map(p => p[X.ID])).size, rows);
  const hdr = Csv.parse(text)[0];
  same(m.pcCols, hdr);

  // Extended CSV round-trip loses nothing
  const m2 = M.loadMaster(M.toCsv(m), today);
  check(m2.people.every((p, i) => JSON.stringify(Object.entries(p).sort()) === JSON.stringify(Object.entries(m.people[i]).sort())), 'round-trip mismatch');
  same(m2.pcCols.concat(m2.userCols), m.pcCols.concat(m.userCols));

  check(m.people.every(p => p[X.ID] === p[C.REG] + '_' + p[C.FIRST] + '_' + p[C.LAST] || /#\d+$/.test(p[X.ID])));

  // TnT/T&T spelling and header alias are treated as the same
  const tnt = M.loadMaster(text.replace(/T&T/g, 'TnT'), today);
  equal(tnt.pcCols.includes('T&T shirt'), true);
  equal(M.groupOf(M.room(tnt.people.find(p => /^T&T/.test(M.room(p))))), 'T&T');
  const planTnt = M.planImport(m, Csv.toRecords(Csv.parse(text.replace(/T&T/g, 'TnT'))));
  check(planTnt.matched.every(x => x.changes.length === 0), 'spelling change should not look like a field change');
  equal(planTnt.added.length + planTnt.missing.length, 0);

  // Re-importing the same export: no changes, nothing new/missing
  const plan = M.planImport(m2, Csv.toRecords(Csv.parse(text)));
  equal(plan.matched.length, rows);
  equal(plan.added.length + plan.missing.length + plan.renames.length, 0);
  check(plan.matched.every(x => x.changes.length === 0));

  // Override survives import; editing PC value back clears it
  const p0 = m2.people[0];
  M.setField(p0, C.ROOM, 'Sparks D');
  equal(M.room(p0), 'Sparks D');
  M.applyPlan(m2, plan, { add: new Set(), deactivate: new Set(), rename: new Set() }, today);
  equal(M.room(p0), 'Sparks D');
  equal(M.pendingChanges(m2).length, 1);
  M.setField(p0, C.ROOM, p0[C.ROOM]);
  equal(p0['ov:' + C.ROOM], undefined);

  // Pending change clears itself once the next export reflects it; PC columns are never edited locally
  const pcR = Csv.toRecords(Csv.parse(text));
  const target = pcR.records.find(r => M.matchKey(r) === M.matchKey(p0));
  const pcBefore = p0[C.ROOM];
  M.setField(p0, C.ROOM, 'Sparks D');
  equal(p0[C.ROOM], pcBefore);                       // PC value untouched
  target[C.ROOM] = 'Sparks D';                                      // PC caught up
  const pl = M.planImport(m2, pcR);
  equal(pl.matched.find(x => x.person === p0).resolved.length, 1);
  const r2 = M.applyPlan(m2, pl, { add: new Set(), deactivate: new Set(), rename: new Set() }, today);
  equal(r2.resolved, 1);
  equal(M.pendingChanges(m2).length, 0);
  equal(p0[C.ROOM], 'Sparks D');

  // Rename + new + missing scenario
  const pc = Csv.toRecords(Csv.parse(text));
  // The people are picked from whatever export is given (no names are written into this test): a clubber to be renamed, and one from another registration to be withdrawn.
  const isKid = r => !/volunteer/i.test(r[C.SELECTION] || '') && r[C.ROOM] !== 'Volunteers';
  const victim = pc.records.find(r => isKid(r) && (r[C.FIRST] || '').length >= 4 && pc.records.filter(o => o[C.REG] === r[C.REG]).length === 1);
  const gone = pc.records.find(r => isKid(r) && r !== victim && r[C.REG] !== victim[C.REG]);
  const oldFirst = victim[C.FIRST];
  victim[C.FIRST] = oldFirst + oldFirst.slice(-1);    // typo fix upstream (a doubled last letter)
  pc.records.splice(pc.records.indexOf(gone), 1);       // withdrawn
  pc.records.push(Object.assign({}, gone, { [C.REG]: '1', [C.FIRST]: 'Brand', [C.LAST]: 'New' }));
  const m3 = M.loadMaster(text, today);
  const idBefore = m3.people.find(p => p[C.REG] === victim[C.REG] && p[C.FIRST] === oldFirst)[X.ID];
  const plan3 = M.planImport(m3, pc);
  equal(plan3.renames.length, 1);
  equal(plan3.added.length, 1);
  equal(plan3.missing.length, 1);
  const res = M.applyPlan(m3, plan3, { add: new Set(plan3.added), deactivate: new Set(plan3.missing), rename: new Set(plan3.renames.filter(r => r.accept)) }, '2026-11-04');
  const expected = { updated: rows - 2, added: 1, deactivated: 1, renamed: 1, reactivated: 0, resolved: 0, superseded: 0, kept: 0 };
  same(new Set(Reflect.ownKeys(res)), new Set([...Object.keys(expected), 'ids', 'loose']), 'merge result keys');
  Object.entries(expected).forEach(([key, value]) => equal(res[key], value, 'merge counter ' + key));
  const renamed = m3.people.find(p => p[C.REG] === victim[C.REG] && p[C.FIRST] === victim[C.FIRST]);
  check(renamed && renamed[X.ID] === idBefore, 'ID changed across rename');

  // Calendar: Q2 nights match the printed Sparks/T&T sheets; 11/25 is NO CLUB; shifting keeps weekday
  if (process.argv[3]) {
    const Cal = require('../calendar.js');
    const cal = Cal.load(fs.readFileSync(process.argv[3], 'utf8'));
    same(Cal.nights(cal, 'Q2').map(r => Cal.short(r.Date)), ['10/28', '11/4', '11/11', '11/18', '12/2', '12/9', '12/16']);
    const rt = Cal.load(Cal.toCsv(cal));
    same(rt, cal);
    const before = new Date(cal[0].Date + 'T12:00:00Z').getUTCDay();
    Cal.shiftWeeks(rt, 52);
    equal(new Date(rt[0].Date + 'T12:00:00Z').getUTCDay(), before);
    equal(rt[0].Date, '2027-09-08');
    global.Model = M; global.Calendar = Cal;
    const R = require('../reports.js');
    const s = { quarter: 'Q2', dates: '' };
    const att = R.LIST.find(r => r.id === 'attendance').render({ master: m, settings: s, calendar: cal, opts: {} });
    const clubbers = R.kids(m);
    const pages = R.roomsOf(clubbers).reduce((total, room) => {
      const count = m.people.filter(p => M.room(p) === room && M.isActive(p) &&
        (M.isClubber(p) || M.isVolunteer(p))).length;
      return total + Math.ceil(count / 20);
    }, 0);
    equal((att.match(/class="date"/g) || []).length, pages * 7, 'attendance date columns across pages');
    const med = R.LIST.find(r => r.id === 'binderAll').render({ master: m, settings: s, calendar: cal, opts: {} });
    const vol = m.people.find(M.isVolunteer);
    check(vol && !med.includes(M.fullName(vol)), 'volunteer in the binder report');
    check(!R.LIST.some(r => r.id === 'birthdays'));
    const set2 = Object.assign({ club: 'AWANA Club 2026-2027', motto: 'm' }, s);
    check(!R.LIST.some(r => ['schedule', 'rotation', 'attendanceSummary', 'ecClass', 'ecName', 'medical', 'medicalClass', 'medicalAll'].includes(r.id)), 'the dropped and folded reports are gone');
    const les = R.LIST.find(r => r.id === 'lessons').render({ master: m, settings: set2, calendar: cal, opts: {} });
    check(les.includes('Bear Hug 1') && les.includes('God Made the Light'));
    if (process.argv[4]) {
      const Rot = require('../rotation.js');
      const grid = Rot.load(fs.readFileSync(process.argv[4], 'utf8'));
      same(Rot.load(Rot.toCsv(grid)), grid);
    }
    // A saved name-first order falls back to color-first.
    const tn = R.LIST.find(r => r.id === 'teams').render({ master: m, settings: set2, calendar: cal, opts: { order: 'name' } });
    check(/<th>Q2 Color Team<\/th><th>Full name<\/th><th>Class<\/th>/.test(tn), 'team report column order');
  }
}

try {
  run();
  console.log(passed + ' passed, 0 failed');
} catch (error) {
  // Even a parse or render error can contain data from the export.
  const detail = error instanceof CheckFailure ? error.message : 'could not complete check ' + (passed + 1);
  console.error('Import and merge test failed: ' + detail);
  process.exitCode = 1;
}

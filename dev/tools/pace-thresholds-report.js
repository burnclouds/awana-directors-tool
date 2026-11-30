// N68: read-only pace-threshold report for the owner's real data file. Prints counts and medians only: no names, no IDs.
// Usage: node dev/tools/pace-thresholds-report.js <real-data.json>
// The data file must be outside this repository (the script refuses a path inside it). Nothing is written.
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, '..', 'app');
const Season = require(path.join(app, 'season.js')), M = require(path.join(app, 'model.js')), Pace = require(path.join(app, 'pace.js'));

const file = process.argv[2];
if (!file) { console.error('Usage: node dev/tools/pace-thresholds-report.js <real-data.json>'); process.exit(2); }
const abs = path.resolve(file), repo = path.resolve(__dirname, '..', '..');
if (abs === repo || abs.startsWith(repo + path.sep)) { console.error('Refused: the data file is inside the repository. Keep it outside.'); process.exit(2); }
if (!fs.existsSync(abs)) { console.error('No such file.'); process.exit(2); }

const s = Season.fromJson(fs.readFileSync(abs, 'utf8'));
const master = M.fromRoster(s.roster), calendar = s.calendar;
const rows = Pace.rows({ master, season: s, calendar });
const C = Pace.CFG;
const f1 = x => x === null || x === undefined ? '—' : (Math.round(x * 100) / 100).toString();

console.log('Pace thresholds (current): GOAL ' + C.GOAL + ', SLOW ' + C.SLOW + ', WATCH ' + C.WATCH + ', WINDOW ' + C.WINDOW + ', MIN_NIGHTS ' + C.MIN_NIGHTS + ', QUIET ' + C.QUIET + ', FIRST_NIGHT ' + C.FIRST_NIGHT);
console.log('Children judged (MIN_NIGHTS or more nights, class entered): ' + rows.filter(r => r.roomEntered && r.nights >= C.MIN_NIGHTS).length + ' of ' + rows.length + ' active children');

console.log('\nLists (counts only):');
const lists = {};
rows.forEach(r => { if (r.list) lists[r.list] = (lists[r.list] || 0) + 1; });
['stalled', 'steady', 'encourage'].forEach(k => console.log('  ' + k + ': ' + (lists[k] || 0)));

console.log('\nBy class (judged children):');
Pace.room(rows).forEach(r => {
  // as the app does: a class with no sign-offs entered is "not entered yet", not a pace
  if (!r.entered) { console.log('  ' + r.room + ': children ' + r.kids + ', not entered yet'); return; }
  console.log('  ' + r.room + ': children ' + r.kids + ', rated ' + (r.rated || 0) + ', median ' + f1(r.median) + ', slow (under SLOW) ' + (r.slow || 0) + ', signed ' + (r.signed || 0));
});

// How the overall rate (core sections per attended night) spreads, so the thresholds can be checked against real pace.
const judged = rows.filter(r => r.roomEntered && r.nights >= C.MIN_NIGHTS && r.overall !== null && r.overall !== undefined);
const band = x => x === 0 ? '0' : x < C.SLOW ? 'under SLOW' : x < C.WATCH ? 'SLOW to WATCH' : x < C.GOAL ? 'WATCH to GOAL' : 'GOAL or more';
const bands = {};
judged.forEach(r => { const b = band(r.overall); bands[b] = (bands[b] || 0) + 1; });
console.log('\nOverall pace, core sections per attended night (judged children):');
['0', 'under SLOW', 'SLOW to WATCH', 'WATCH to GOAL', 'GOAL or more'].forEach(b => console.log('  ' + b + ': ' + (bands[b] || 0)));

const recentJudged = judged.filter(r => r.recent !== null && r.recent !== undefined);
const rb = {};
recentJudged.forEach(r => { const b = band(r.recent); rb[b] = (rb[b] || 0) + 1; });
console.log('\nRecent pace (last ' + C.WINDOW + ' nights), judged children:');
['0', 'under SLOW', 'SLOW to WATCH', 'WATCH to GOAL', 'GOAL or more'].forEach(b => console.log('  ' + b + ': ' + (rb[b] || 0)));

const first = rows.filter(r => r.nights && r.firstNight >= C.FIRST_NIGHT).length;
console.log('\nChildren with ' + C.FIRST_NIGHT + '+ sections on their first night here: ' + first);

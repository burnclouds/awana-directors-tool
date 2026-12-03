// The volunteer list (N91): each volunteer's name, class and ONE phone. Order: a phone entered by hand (x_VolPhone, always primary), then Mobile, then Home.
// Work, other and email are never printed. Planning Center joins several numbers in one cell with a bare ";": only the first is used.
// Invented values only. Usage: node test/contact-lists.test.js
const assert = require('assert');
const M = require('../model.js'), Reports = require('../reports.js');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
function master(vals) {
  const m = M.emptyMaster(); m.pcCols = M.TRACKED.slice();
  const rec = { 'First Name': 'Vera', 'Last Name': 'Volunteer', 'Assignment Area: Classes': 'Sparks A', 'Selection': 'Volunteer', 'Registration ID': '7000009' };
  M.addManualPerson(m, rec, '2026-10-01'); Object.assign(m.people[0], vals); return m;
}
const render = m => Reports.LIST.find(r => r.id === 'volunteers').render({ master: m, settings: { quarter: 'Q1', club: 'x' }, calendar: [], opts: {} });
const cells = html => [...html.matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(r => ({ name: r[1], cls: r[2], phone: r[3] }));
const text = h => h.replace(/<[^>]+>/g, '');
const phoneOf = vals => text(cells(render(master(vals)))[0].phone);

test('the list has one phone per volunteer, and no email, work or other number anywhere on the sheet', () => {
  const html = render(master({ 'Mobile Phone Number': '555-0100', 'Work Phone Number': '555-0199', 'Other Phone Number': '555-0198', 'Home Email Address': 'v@x.test' }));
  assert.ok(!/@/.test(html), 'no email address');
  assert.ok(!/555-0199|555-0198/.test(html), 'no work or other number');
  assert.ok(!/Email|Work|Other/.test(html.replace(/<[^>]+>/g, ' ')), 'no column for them');
  assert.strictEqual(phoneOf({ 'Mobile Phone Number': '555-0100', 'Home Phone Number': '555-0102' }), '555-0100', 'mobile before home');
});
test('email is off on the print by default, and the option adds one email column (first filled in: home, work, other)', () => {
  const m = master({ 'Home Email Address': '', 'Work Email Address': 'w@x.test', 'Other Email Address': 'o@x.test' });
  assert.ok(!/@/.test(render(m)), 'off by default');
  const on = Reports.LIST.find(r => r.id === 'volunteers').render({ master: m, settings: { quarter: 'Q1', club: 'x' }, calendar: [], opts: { email: true } });
  assert.ok(/Email/.test(text(on)), 'column heading');
  assert.ok(/w@x\.test/.test(on) && !/o@x\.test/.test(on), 'work used when home is empty; other not shown');
});
test('inactive volunteers are listed too', () => {
  const m = master({ 'Mobile Phone Number': '555-0100', 'x_Active': '0' });
  assert.strictEqual(cells(render(m)).length, 1, 'the inactive volunteer is on the list');
});
test('a phone entered by hand is used and is always primary, even when Mobile is on file', () => {
  assert.strictEqual(phoneOf({ 'Mobile Phone Number': '555-0100', 'x_VolPhone': '(937) 555-0150' }), '(937) 555-0150');
});
test('with no mobile, the home number is used; a number with fewer than 7 digits is skipped', () => {
  assert.strictEqual(phoneOf({ 'Mobile Phone Number': '', 'Home Phone Number': '555-0102' }), '555-0102');
  assert.strictEqual(phoneOf({ 'Mobile Phone Number': '555-01' }), '', 'too short: no phone shown');
});
test('a cell holding several numbers shows only the first one', () => {
  assert.strictEqual(phoneOf({ 'Mobile Phone Number': '555-0100;555-0101' }), '555-0100');
  assert.strictEqual(phoneOf({ 'Mobile Phone Number': ' 555-0100 ;  555-0101 ' }), '555-0100');
});
test('markup in a name or a typed phone is escaped', () => {
  const html = render(master({ 'x_VolPhone': '<b>555-0150</b>' }));
  assert.ok(!/<b>/.test(html) && /&lt;b&gt;/.test(html), 'escaped');
});

test('N13 the list is ordered by class (the app\'s class order), then last name; a volunteer with no class comes after every class', () => {
  const m = M.emptyMaster(); m.pcCols = M.TRACKED.slice();
  [['Zed', 'Adams', 'T&T Boys (Group A)'], ['Amy', 'Young', 'Sparks A'], ['Bea', 'Zimmer', 'Puggles'], ['Cal', 'Baker', 'Sparks A'], ['Dee', 'Moore', 'Volunteers'], ['Eve', 'Allen', 'Cubbies']]
    .forEach(([f, l, room], i) => M.addManualPerson(m, { 'First Name': f, 'Last Name': l, 'Assignment Area: Classes': room, 'Selection': 'Volunteer', 'Registration ID': '71000' + i }, '2026-10-01'));
  const rows = [...render(m).matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td>/g)].map(r => [text(r[1]), text(r[2])]);
  assert.deepStrictEqual(rows.map(r => r[0]), ['Zimmer, Bea', 'Allen, Eve', 'Baker, Cal', 'Young, Amy', 'Adams, Zed', 'Moore, Dee'], JSON.stringify(rows));
});

console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);

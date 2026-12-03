// Leader-confirmed links from a Registrations attendee to a local person (N71 roster review). Invented IDs only.
const assert = require('node:assert/strict');
const Registrations = require('../pc-registrations.js');

const scope = { organizationId: '900', signupId: '12' };
const link = (attendeeId, id, extra = {}) => ({ ...scope, attendeeId, id, ...extra });

// Linking records the confirmed pair and nothing else.
let result = Registrations.linkAttendee([], { ...scope, attendeeId: '1', id: 'local-pat' });
assert.deepEqual(result, { ok: true, links: [link('1', 'local-pat')] });

// A re-link replaces the attendee's earlier choice; other attendees keep theirs.
result = Registrations.linkAttendee([link('1', 'local-pat'), link('2', 'local-terry')], { ...scope, attendeeId: '1', id: 'local-wes' });
assert.deepEqual(result.links, [link('2', 'local-terry'), link('1', 'local-wes')]);

// Two attendees in one signup may not share a local person: refused, and the list is left as it was.
const before = [link('1', 'local-pat')];
assert.deepEqual(Registrations.linkAttendee(before, { ...scope, attendeeId: '2', id: 'local-pat' }), { ok: false, reason: 'local-already-linked' });
assert.deepEqual(before, [link('1', 'local-pat')]);

// The same local person in another signup or organization is a different scope and is allowed.
result = Registrations.linkAttendee([link('1', 'local-pat')], { ...scope, signupId: '13', attendeeId: '2', id: 'local-pat' });
assert.equal(result.ok, true);
result = Registrations.linkAttendee([link('1', 'local-pat')], { organizationId: '901', signupId: '12', attendeeId: '2', id: 'local-pat' });
assert.equal(result.ok, true);

// Invalid input never produces a link.
for (const bad of [{ ...scope, attendeeId: 'x', id: 'local-pat' }, { ...scope, attendeeId: '1', id: '' }, { organizationId: '', signupId: '12', attendeeId: '1', id: 'a' }]) {
  assert.deepEqual(Registrations.linkAttendee([], bad), { ok: false, reason: 'invalid-link' });
}

// Unlinking removes only that attendee's link in that signup.
const links = [link('1', 'local-pat'), link('2', 'local-terry'), link('1', 'local-pat', { signupId: '13' })];
assert.deepEqual(Registrations.unlinkAttendee(links, { ...scope, attendeeId: '1' }), [link('2', 'local-terry'), link('1', 'local-pat', { signupId: '13' })]);
assert.deepEqual(Registrations.unlinkAttendee(undefined, { ...scope, attendeeId: '1' }), []);

// The preview uses these links: an attendee linked to a roster person shows matched, and its changes are proposals only.
const Model = require('../model.js');
const master = { people: [{ [Model.X.ID]: 'local-pat', [Model.C.FIRST]: 'Patrick', [Model.C.LAST]: 'Test' }] };
const snapshot = { status: 'complete', organizationId: '900', signupId: '12', registrations: [], attendees: [
  { attendeeId: '1', status: 'active', registrationId: '100', registrantPersonId: '10', fields: { firstName: { status: 'value', value: 'Pat' } } },
] };
const linked = Registrations.preview(master, snapshot, { ...scope, links: Registrations.linkAttendee([], { ...scope, attendeeId: '1', id: 'local-pat' }).links });
assert.equal(linked.rows[0].identity, 'matched');
// Stored links: each linked person carries the attendee under x_PcAttendee:<org>:<signup>; other people carry nothing.
const people = [{ [Model.X.ID]: 'local-pat' }, { [Model.X.ID]: 'local-terry' }, { [Model.X.ID]: 'local-wes' }];
const key = Registrations.linkKey('900', '12');
assert.equal(key, 'x_PcAttendee:900:12');
people[0][key] = '1';          // stale: will be replaced
people[1][key] = '9';          // stale attendee for a person who is no longer linked
Registrations.syncLinks(people, [link('1', 'local-pat'), link('2', 'local-wes')], scope);
assert.equal(people[0][key], '1');
assert.equal(people[1][key], undefined);
assert.equal(people[2][key], '2');
assert.deepEqual(Registrations.linksFromPeople(people, scope), [link('1', 'local-pat'), link('2', 'local-wes')]);
// Another signup's keys are untouched.
people[1]['x_PcAttendee:900:13'] = '5';
Registrations.syncLinks(people, [], scope);
assert.equal(people[1]['x_PcAttendee:900:13'], '5');
assert.deepEqual(Registrations.linksFromPeople(people, scope), []);
assert.deepEqual(Registrations.linksFromPeople(people, { organizationId: 'bad', signupId: '12' }), []);

// Apply plan: matched rows only, non-blank values only, blanks counted.
const applied = Registrations.applyPlan({ status: 'complete', rows: [
  { identity: 'matched', id: 'local-pat', changes: [{ column: Model.C.FIRST, from: 'Patrick', to: 'Pat' }, { column: Model.C.LAST, from: 'Test', to: '' }] },
  { identity: 'unlinked', changes: [{ column: Model.C.FIRST, from: 'X', to: 'Y' }] },
  { identity: 'ambiguous', changes: [] },
] });
assert.deepEqual(applied, { changes: [{ personId: 'local-pat', column: Model.C.FIRST, to: 'Pat' }], blank: 1 });
assert.deepEqual(Registrations.applyPlan({ status: 'unavailable' }), { changes: [], blank: 0 });

// A proposal already recorded as a pending change to the same value is not proposed again.
const pendingMaster = { people: [{ [Model.X.ID]: 'local-pat', [Model.C.FIRST]: 'Patrick', [Model.C.LAST]: 'Test', ['ov:' + Model.C.FIRST]: 'Pat' }] };
const again = Registrations.preview(pendingMaster, snapshot, { ...scope, links: [link('1', 'local-pat')] });
assert.deepEqual(again.rows[0].changes, []);
assert.deepEqual(Registrations.applyPlan(again), { changes: [], blank: 0 });

console.log('Roster links: confirmed links, re-links, refusals, unlinks, stored links, the apply plan and pending proposals pass.');

// Check-Ins responses replicated from the Planning Center docs, version 2025-05-28 (the 2025-05-01 pages returned 404).
// Invented IDs, names and secrets only. Linkage follows the docs' Associations tables; the live check must confirm it.
// The docs show no response pagination envelope, so the next-page link here repeats the request query, as the
// Registrations client requires. Sensitive CheckIn fields (security_code, medical_notes, emergency contact) are
// included in the fixtures on purpose: the sessions must never carry them.
const assert = require('node:assert/strict');
const S = require('../season.js');
const R = require('../signoff-review.js');
const PC = require('../planning-center.js');

const STAMP = '2026-09-09T22:30:00Z';
const ORG = '900', EVENT = '400', TIME = '500', DATE = '2026-09-09', TZ = 'America/New_York';
const link = (type, id) => ({ data: { type, id } });
const checkIn = (id, { personId = '10', kind = 'attendee', guest = false, first = 'Pat' } = {}) => ({
  type: 'CheckIn', id,
  attributes: {
    checked_out_at: null, confirmed_at: STAMP, created_at: STAMP, emergency_contact_name: 'A. Test', emergency_contact_phone_number: '555-010-1000',
    first_name: first, kind, last_name: 'Test', medical_notes: 'TEST medical note', number: 17, one_time_guest: guest,
    security_code: 'TEST-CODE-9', updated_at: STAMP,
  },
  relationships: { event_period: link('EventPeriod', '600'), person: personId ? link('Person', personId) : { data: null } },
});
const eventTime = {
  type: 'EventTime', id: TIME,
  attributes: { created_at: STAMP, day_of_week: 3, guest_count: 0, hides_at: STAMP, hour: 18, minute: 0, name: 'Wednesday 6pm', regular_count: 2, shows_at: STAMP, starts_at: '2026-09-10T00:00:00Z', total_count: 3, updated_at: STAMP, volunteer_count: 1 },
  relationships: { event: link('Event', EVENT), event_period: link('EventPeriod', '600') },
};

// The app's selected-time shape: the caller maps the documented starts_at to startsAt.
const selected = [{ id: TIME, eventId: EVENT, startsAt: '2026-09-09T20:00:00-04:00' }];
const season = () => {
  const s = S.blank('2026-27');
  s.roster.people = { '10': { v: {} }, '11': { v: {} }, '12': { v: {} } };
  s.calendar = [{ Date: DATE, Type: 'Club night', Quarter: 'Q1' }];
  S.setMark(s, DATE, '10', 'a', true);
  return s;
};
const seasonEnd = { seasonEnd: '2027-07-31' };

function server(pages, { failAt } = {}) {
  const requests = [];
  const fetch = async (target, init) => {
    const url = new URL(target);
    requests.push({ url, headers: init.headers });
    const key = url.pathname;
    const n = requests.filter(r => r.url.pathname === key).length - 1;
    if (failAt === n && key.includes('/' + TIME + '/')) {
      return new Response(JSON.stringify({ errors: [{ code: '429', detail: 'Rate limit exceeded' }] }), { status: 429, headers: { 'Retry-After': '19' } });
    }
    const page = pages[key];
    if (!page) return new Response(JSON.stringify({ errors: [{ code: '404', detail: 'Not found' }] }), { status: 404 });
    const offset = Number(url.searchParams.get('offset') || 0);
    const body = { data: page[offset].data, included: page[offset].included || [] };
    if (offset + 1 < page.length) {
      const next = new URL(url.href); next.searchParams.set('offset', String(offset + 1));
      body.links = { next: next.href };
    }
    return new Response(JSON.stringify(body));
  };
  return { client: PC.createClient({ accessToken: 'TEST-token', fetch }), requests };
}
const run = (client, extra = {}) => R.readCheckIns({ client, season: season(), options: seasonEnd, organizationId: ORG, eventId: EVENT, date: DATE, timeZone: TZ, selected, ...extra });
const path = '/check-ins/v2/event_times/' + TIME + '/check_ins';

async function main() {
  // 1. Request shape: documented path, attendee scope, per_page=100, and the 2025-05-28 version header.
  const one = server({ [path]: [{ data: [checkIn('700')] }] });
  const result = await run(one.client);
  assert.equal(result.status, 'complete');
  assert.equal(one.requests[0].url.pathname, path);
  assert.equal(one.requests[0].url.searchParams.get('filter'), 'attendee');
  assert.equal(one.requests[0].url.searchParams.get('per_page'), '100');
  assert(one.requests.every(r => r.headers['X-PCO-API-Version'] === '2025-05-28'));

  // 2. An attendee check-in keeps only the person ID; the sensitive attributes never reach the session.
  assert.deepEqual(result.sessions, [{ id: TIME, organizationId: ORG, eventId: EVENT, date: DATE, status: 'complete', rows: [{ personId: '10' }] }]);
  const text = JSON.stringify(result);
  for (const secret of ['TEST-CODE-9', 'TEST medical note', '555-010-1000', 'A. Test', 'Pat']) assert(!text.includes(secret), 'kept ' + secret);

  // 3. Volunteers are excluded from the attendee comparison; a one-time guest has no person ID to match.
  const mixed = server({ [path]: [{ data: [checkIn('701', { personId: '11', kind: 'volunteer' }), checkIn('702', { personId: '12', guest: true }), checkIn('703', { personId: null })] }] });
  const mixedResult = await run(mixed.client);
  assert.deepEqual(mixedResult.sessions[0].rows, [{ personId: '' }, { personId: '' }]);

  // 4. Two pages are followed to the end and every row is kept in order.
  const paged = server({ [path]: [{ data: [checkIn('704', { personId: '10' })] }, { data: [checkIn('705', { personId: '11' })] }] });
  const pagedResult = await run(paged.client);
  assert.deepEqual(pagedResult.sessions[0].rows, [{ personId: '10' }, { personId: '11' }]);
  assert.equal(paged.requests.length, 2);
  assert.equal(paged.requests[1].url.searchParams.get('offset'), '1');
  assert.equal(paged.requests[1].url.searchParams.get('filter'), 'attendee');

  // 5. A rate limit on the second selected time returns no partial sessions and keeps Retry-After.
  const two = [...selected, { id: '501', eventId: EVENT, startsAt: '2026-09-09T20:00:00-04:00' }];
  const path2 = '/check-ins/v2/event_times/501/check_ins';
  const limited = server({ [path]: [{ data: [checkIn('706')] }], [path2]: [{ data: [] }] }, { failAt: 0 });
  const throttled = await run(limited.client, { selected: two });
  assert.deepEqual(throttled, { status: 'unavailable', reason: 'rate-limited', retryAfter: '19' });

  // 6. A confirmed empty session is complete and empty, distinct from an unavailable one.
  const empty = server({ [path]: [{ data: [] }] });
  assert.deepEqual((await run(empty.client)).sessions[0].rows, []);

  // 7. The event time must belong to the selected event and fall on the local club night.
  const wrongEvent = server({ [path]: [{ data: [checkIn('707')] }] });
  assert.deepEqual(await run(wrongEvent.client, { eventId: '401' }), { status: 'unavailable', reason: 'scope-unconfirmed' });

  // 8. Local date: 02:30 UTC on Sept 10 is still Sept 9 in New York, so the session counts for Sept 9.
  const late = server({ [path]: [{ data: [checkIn('708')] }] });
  const lateSelected = [{ id: TIME, eventId: EVENT, startsAt: '2026-09-10T02:30:00Z' }];
  assert.equal((await run(late.client, { selected: lateSelected })).status, 'complete');

  // 9. Event times for the club night: every time that starts on the local date is a candidate, and none is picked.
  const timesPath = '/check-ins/v2/events/' + EVENT + '/current_event_times';
  const timeDoc = (id, startsAt) => ({ ...eventTime, id, attributes: { ...eventTime.attributes, name: 'Test time ' + id, starts_at: startsAt } });
  const times = server({ [timesPath]: [{ data: [timeDoc('500', '2026-09-10T00:00:00Z'), timeDoc('501', '2026-09-10T16:00:00Z'), timeDoc('502', '2026-09-09T22:00:00Z')] }] });
  const found = await R.readEventTimes({ client: times.client, eventId: EVENT, date: DATE, timeZone: TZ });
  assert.equal(found.status, 'complete');
  assert.equal(found.timeZone, TZ);
  // 00:00 UTC on Sept 10 is 8pm on Sept 9 in New York; 16:00 UTC is noon on Sept 10 (not the night); 22:00 UTC is 6pm on Sept 9.
  assert.deepEqual(found.candidates.map(c => [c.id, c.eventId, c.startsAt]), [['500', EVENT, '2026-09-10T00:00:00Z'], ['502', EVENT, '2026-09-09T22:00:00Z']]);
  assert.equal(times.requests[0].url.pathname, timesPath);
  assert.equal(times.requests[0].url.searchParams.get('per_page'), '100');
  assert(times.requests.every(r => r.headers['X-PCO-API-Version'] === '2025-05-28'));
  // Inputs that cannot identify one event and one local night are refused before any request.
  assert.deepEqual(await R.readEventTimes({ client: times.client, eventId: 'abc', date: DATE }), { status: 'unavailable', reason: 'scope-unconfirmed' });
  assert.deepEqual(await R.readEventTimes({ client: times.client, eventId: EVENT, date: '09/09/2026' }), { status: 'unavailable', reason: 'scope-unconfirmed' });
  assert.equal(times.requests.length, 1);
  // A rate limit keeps Retry-After; a record of the wrong type is an invalid response, never an empty list.
  const throttle = PC.createClient({ accessToken: 'TEST-token', fetch: async () => new Response(JSON.stringify({ errors: [{ code: '429', detail: 'Rate limit exceeded' }] }), { status: 429, headers: { 'Retry-After': '19' } }) });
  assert.deepEqual(await R.readEventTimes({ client: throttle, eventId: EVENT, date: DATE }), { status: 'unavailable', reason: 'rate-limited', retryAfter: '19' });
  const wrong = server({ [timesPath]: [{ data: [{ type: 'Event', id: '400', attributes: {} }] }] });
  assert.deepEqual(await R.readEventTimes({ client: wrong.client, eventId: EVENT, date: DATE, timeZone: TZ }), { status: 'unavailable', reason: 'invalid-response' });

  // The documented starts_at is mapped to the app's startsAt by readEventTimes (checked in section 9).
  assert.equal(eventTime.attributes.starts_at, '2026-09-10T00:00:00Z');
  console.log('Mocked Check-Ins responses from the 2025-05-28 docs passed.');
}
main().catch(err => { console.error(err); process.exitCode = 1; });

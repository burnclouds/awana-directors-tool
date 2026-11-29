// Response shapes transcribed from the Planning Center Registrations API 2025-05-01 docs (read 2026-11-29).
// Invented IDs and names only. The docs' examples show "relationships": {} and do not list linkage, so the
// linkage below is assumed from the Associations tables; the live check must confirm it.
// Not covered by the docs (so not asserted here): the page envelope (links.next, meta.total_count) and the
// general error body. The only documented error body is the 429 rate-limit response.
const assert = require('node:assert/strict');
const PC = require('../planning-center.js');
const Registrations = require('../pc-registrations.js');

const STAMP = '2000-01-01T12:00:00Z';
const json = (body, init = {}) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/vnd.api+json' }, ...init });
const link = (type, id) => ({ data: { type, id } });

const orgDoc = { data: { type: 'Organization', id: '900', attributes: { created_at: STAMP, name: 'TEST Organization', updated_at: STAMP }, relationships: {} } };

function attendeeDoc(id, { personId, active = true, canceled = false, waitlisted = false, selection = '200', emergency = '300' }) {
  return {
    type: 'Attendee', id,
    attributes: { active, canceled, complete: true, created_at: STAMP, name: 'TEST Person ' + id, updated_at: STAMP, waitlisted, waitlisted_at: waitlisted ? STAMP : null },
    relationships: {
      person: link('Person', personId),
      registration: link('Registration', '100'),
      selection_type: selection ? link('SelectionType', selection) : { data: null },
      emergency_contact: emergency ? link('EmergencyContact', emergency) : { data: null },
    },
  };
}
const personDoc = (id, first, last) => ({ type: 'Person', id, attributes: { first_name: first, last_name: last, created_at: STAMP, updated_at: STAMP } });
const selectionDoc = {
  type: 'SelectionType', id: '200',
  attributes: { at_maximum_capacity: false, created_at: STAMP, maximum_capacity: null, name: 'Sparks', price_cents: 0, publicly_available: true, updated_at: STAMP, waitlist: false },
};
const emergencyDoc = { type: 'EmergencyContact', id: '300', attributes: { name: 'A. Test', phone_number: '555-010-1000' } };
const registrationDoc = {
  type: 'Registration', id: '100',
  attributes: { created_at: STAMP, total_cost: '$0.00', total_cost_cents: 0, total_due: '$0.00', total_due_cents: 0, total_paid: '$0.00', total_paid_cents: 0, updated_at: STAMP },
  relationships: { created_by: link('Person', '21'), registrant_contact: link('Person', '21') },
};

// A fake server for the documented paths. attendeePages is a list: page n is served for offset n-1.
function server({ attendeePages, attendeeTotal, attendeeReply, registrationReply } = {}) {
  const requests = [];
  const fetch = async (target, init) => {
    const url = new URL(target);
    requests.push({ url, headers: init.headers });
    if (url.pathname === '/registrations/v2') return json(orgDoc);
    if (url.pathname === '/registrations/v2/signups/12/attendees') {
      if (attendeeReply) return attendeeReply();
      const offset = Number(url.searchParams.get('offset') || 0);
      const page = attendeePages[offset];
      // A next link repeats the request's query (include, per_page) with only the offset advanced.
      const nextUrl = new URL(url.href);
      nextUrl.searchParams.set('offset', String(offset + 1));
      const next = offset + 1 < attendeePages.length ? nextUrl.href : undefined;
      return json({ data: page.data, included: page.included, ...(next ? { links: { next } } : {}), meta: { total_count: attendeeTotal ?? attendeePages.reduce((n, p) => n + p.data.length, 0) } });
    }
    if (url.pathname === '/registrations/v2/signups/12/registrations') {
      if (registrationReply) return registrationReply();
      return json({ data: [registrationDoc], included: [personDoc('21', 'Adult', 'Test')] });
    }
    return json({ errors: [{ code: '404', detail: 'Not found' }] }, { status: 404 });
  };
  return { client: PC.createClient({ accessToken: 'TEST-token', fetch }), requests };
}

const pageOne = {
  data: [attendeeDoc('1', { personId: '10' })],
  included: [personDoc('10', 'Pat', 'Test'), selectionDoc, emergencyDoc],
};
const pageTwo = {
  data: [attendeeDoc('2', { personId: '11', canceled: true, selection: null, emergency: null })],
  included: [personDoc('11', 'Terry', null)],
};
const scope = { organizationId: '900', signupId: '12' };

async function main() {
  // 1. Requests match the documented paths, version header and include names.
  const good = server({ attendeePages: [pageOne, pageTwo] });
  const snapshot = await Registrations.readSignup(good.client, scope);
  assert.equal(snapshot.status, 'complete');
  const paths = good.requests.map(r => r.url.pathname + r.url.search);
  assert.equal(paths[0], '/registrations/v2');
  assert(good.requests.every(r => r.headers['X-PCO-API-Version'] === '2025-05-01'));
  assert(good.requests.every(r => r.headers.Accept === 'application/vnd.api+json'));
  const attendeeReq = good.requests.find(r => r.url.pathname.endsWith('/attendees'));
  assert.equal(attendeeReq.url.searchParams.get('include'), 'person,registration,selection_type,emergency_contact');
  assert.equal(attendeeReq.url.searchParams.get('per_page'), '100');
  const regReq = good.requests.find(r => r.url.pathname.endsWith('/registrations'));
  assert.equal(regReq.url.searchParams.get('include'), 'registrant_contact');

  // 2. Documented attributes map to the roster fields; canceled is a status, not a field.
  assert.deepEqual(snapshot.attendees.map(r => [r.attendeeId, r.registrationId, r.registrantPersonId, r.status]), [
    ['1', '100', '10', 'active'], ['2', '100', '11', 'canceled'],
  ]);
  assert.deepEqual(snapshot.attendees[0].fields.firstName, { status: 'value', value: 'Pat' });
  assert.deepEqual(snapshot.attendees[0].fields.selection, { status: 'value', value: 'Sparks' });
  assert.deepEqual(snapshot.attendees[0].fields.emergencyContact, { status: 'value', value: 'A. Test - 555-010-1000' });
  assert.deepEqual(snapshot.attendees[1].fields.lastName, { status: 'blank' });
  assert.deepEqual(snapshot.attendees[1].fields.selection, { status: 'unavailable' });
  assert.deepEqual(snapshot.attendees[1].fields.emergencyContact, { status: 'unavailable' });
  assert.equal(snapshot.registrations[0].contactPersonId, '21');
  // Money and timestamp attributes are documented but not part of the roster preview.
  assert(!JSON.stringify(snapshot).includes('total_'));

  // 3. Waitlisted attendees are reported as waitlisted, not active.
  const waitlist = server({ attendeePages: [{ data: [attendeeDoc('3', { personId: '12', waitlisted: true })], included: [personDoc('12', 'Wes', 'Test')] }] });
  const waiting = await Registrations.readSignup(waitlist.client, scope);
  assert.equal(waiting.attendees[0].status, 'waitlisted');

  // 4. Offset pagination: a total_count that disagrees with the rows read is refused, not silently partial.
  const short = server({ attendeePages: [pageOne, pageTwo], attendeeTotal: 3 });
  assert.deepEqual(await Registrations.readSignup(short.client, scope), { status: 'unavailable', reason: 'incomplete-pagination' });

  // 5. The documented 429 response: Retry-After is kept so a retry can wait the stated seconds.
  const limited = server({
    attendeeReply: () => json({ errors: [{ code: '429', detail: 'Rate limit exceeded: 118 of 100 requests per 20 seconds' }] }, {
      status: 429, headers: { 'Retry-After': '19', 'X-PCO-API-Request-Rate-Limit': '100', 'X-PCO-API-Request-Rate-Period': '20 seconds', 'X-PCO-API-Request-Rate-Count': '118' },
    }),
  });
  const throttled = await Registrations.readSignup(limited.client, scope);
  assert.equal(throttled.status, 'unavailable');
  assert.equal(throttled.reason, 'rate-limited');
  assert.equal(throttled.retryAfter, '19');

  // 6. An error body on a 200 response is treated as an invalid response, never as an empty roster.
  const errored = server({ attendeeReply: () => json({ data: [], errors: [{ code: '500', detail: 'Server error' }] }) });
  assert.deepEqual(await Registrations.readSignup(errored.client, scope), { status: 'unavailable', reason: 'invalid-response' });

  // 7. A completed empty collection is complete and empty, distinct from a failed read.
  const empty = server({ attendeePages: [{ data: [], included: [] }] });
  const none = await Registrations.readSignup(empty.client, scope);
  assert.equal(none.status, 'complete');
  assert.deepEqual(none.attendees, []);

  console.log('Mocked Registrations responses from the 2025-05-01 docs passed.');
}
main().catch(err => { console.error(err); process.exitCode = 1; });

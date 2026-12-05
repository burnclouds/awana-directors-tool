// N71 roster review: read a signup, confirm a link, apply it as a pending change, and undo both.
// The Registrations client is mocked with the documented 2025-05-01 shapes (invented names and IDs).
// Not asserted here: the season file after Undo. See the open question in the N71 handoff.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const child = await page.evaluate(() => App.master.people.find(p => Model.isClubber(p))[Model.X.ID]);
  await page.evaluate(() => {
    const org = { type: 'Organization', id: '900', attributes: { name: 'TEST Organization' } };
    const attendee = { type: 'Attendee', id: '1', attributes: { active: true, canceled: false, waitlisted: false },
      relationships: { person: { data: { type: 'Person', id: '10' } }, registration: { data: { type: 'Registration', id: '100' } },
        selection_type: { data: null }, emergency_contact: { data: null } } };
    const register = { type: 'Registration', id: '100', attributes: {}, relationships: { registrant_contact: { data: { type: 'Person', id: '21' } } } };
    App.season.config.pcOrganizationId = '900';
    App.pcClient = {
      read: async (path, opts) => ({ status: 'complete', data: opts.project({ data: org }) }),
      readPages: async (path, opts) => path.includes('/attendees')
        ? { status: 'complete', rows: [attendee].map(r => opts.project(r, [{ type: 'Person', id: '10', attributes: { first_name: 'Pat', last_name: 'Test' } }])) }
        : { status: 'complete', rows: [register].map(r => opts.project(r, [{ type: 'Person', id: '21', attributes: { first_name: 'Adult', last_name: 'Test' } }])) },
    };
  });
  await page.evaluate(() => { App.planningCenterOn = true; App.showTab('roster'); App.refresh(); });      // N71 gate: the controls are shown in the playtest build; this test runs them on the dev page
  await page.locator('[data-pc-roster]').click();
  const review = page.locator('#pcRosterReview');
  // The roster is not in the season file, so snapshot every person record too.
  const rosterState = () => page.evaluate(() => App.master.people.map(p => JSON.stringify(p)).join('\n'));
  // Give the child a name that differs from the attendee ("Pat Test"), so Apply has a change to make.
  await page.evaluate(id => App.commitScope(() => {
    const person = App.master.people.find(p => p[Model.X.ID] === id);
    person[Model.C.FIRST] = 'Patrick';
    person[Model.C.LAST] = 'Test';
    App.changed();
  }), child);
  const rosterBefore = await rosterState(), pendingBefore = await page.evaluate(() => Model.pendingChanges(App.master).length);
  // Undo writes its own History entry (DATA-FORMAT.md section 10), so the history list is compared separately.
  const seasonBody = () => page.evaluate(() => { const s = JSON.parse(Season.toJson(App.season)); delete s.history; return JSON.stringify(s); });
  const seasonBefore = await seasonBody();

  await t.test('reading a signup shows the attendee as not linked', async () => {
    await review.locator('[name=pcSignup]').fill('12');
    await review.getByRole('button', { name: 'Read signup' }).click();
    await review.getByText('Pat Test').waitFor();
    assert.match(await review.locator('#pcRosterRows').textContent(), /Not linked/);
    assert.match(await review.locator('#pcRosterRows').textContent(), /1 attendees: 0 linked, 1 not linked/);
  });

  await t.test('linking stores the confirmed pair on the person and changes no field', async () => {
    await review.locator('[data-pc-select="0"]').selectOption(child);
    await review.locator('[data-pc-link="0"]').click();
    assert.match(await review.locator('#pcRosterRows').textContent(), /Linked:/);
    assert.equal(await page.evaluate(id => App.master.people.find(p => p[Model.X.ID] === id)['x_PcAttendee:900:12'], child), '1');
    assert.equal(await page.evaluate(() => Model.pendingChanges(App.master).length), pendingBefore);
  });

  await t.test('apply records the matched proposal (Patrick → Pat) as a pending change, and Undo reverses Apply and then the link', async () => {
    await review.locator('[data-pc-apply]').click();
    assert.match(await review.locator('#pcRosterStatus').textContent(), /Applied 1 pending/);
    assert.match(await review.locator('#pcRosterRows').textContent(), /Apply 0 as pending changes/);
    assert.equal(await page.evaluate(() => Model.pendingChanges(App.master).length), pendingBefore + 1);
    await review.getByRole('button', { name: 'Close', exact: true }).click();

    // Undo reverses Apply, then the link (the Undo labels name each step).
    await page.locator('#btnUndo').click();
    assert.equal(await page.evaluate(() => Model.pendingChanges(App.master).length), pendingBefore);
    await page.locator('#btnUndo').click();
    assert.equal(await rosterState(), rosterBefore);
    assert.equal(await seasonBody(), seasonBefore, 'season data after undo (history aside)');
  });

  await t.test('without a connection the dialog says so and cannot read a signup', async () => {
    await page.evaluate(() => { App.pcClient = null; });
    await page.locator('[data-pc-roster]').click();
    assert.equal(await review.getByRole('button', { name: 'Read signup' }).isDisabled(), true);
    assert.match(await review.locator('#pcRosterStatus').textContent(), /Not connected/);
    await review.getByRole('button', { name: 'Close', exact: true }).click();
  });

  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

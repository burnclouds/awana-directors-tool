// N72 review reads applied records from both entry points and leaves drafts untouched.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  await page.evaluate(() => { App.planningCenterOn = true; });      // N71 gate: the Check-Ins panel is shown in the playtest build; this test runs it on the dev page
  // N98: the review button is on the Validate tab (not the Attendance bar or a child's Progress page)
  const openReviewFromValidate = async () => {
    await page.evaluate(() => { App.showTab('options'); document.querySelector('[data-optsub="validate"]').click(); });
    // an unapplied change left on another page asks first: discard it (the tests start from saved data)
    const discard = page.getByRole('button', { name: 'Discard and continue' });
    if (await discard.count()) await discard.click();
    await page.waitForSelector('#tab-validate [data-sign-review]', { state: 'visible', timeout: 5000 });
    await page.click('#tab-validate [data-sign-review]');
  };
  const state = () => page.evaluate(() => ({
    // the records: the review must not change them. The season end and confirmed coverage are saved on purpose (N98) and each save is a logged History entry, so config settings and History are left out.
    file: (() => { const c = JSON.parse(Season.toJson(App.season)); delete c.history; if (c.config) { delete c.config.seasonEnd; delete c.config.coverageConfirmed; } return c; })(),
    pending: App.signoffReviewData().pending,
    dirty: App.dirty()
  }));
  const child = await page.evaluate(() => {
    const p = App.master.people.find(p => Model.isClubber(p) && Model.groupOf(Model.room(p)) === 'Sparks');
    const id = p[Model.X.ID];
    App.commitScope(() => {
      App.calendar.splice(0, App.calendar.length,
        { Date: '2026-09-02', Type: 'Club night', Quarter: 'Q1' },
        { Date: '2026-09-09', Type: 'Club night', Quarter: 'Q1' });
      App.season.progress = {};
      App.season.attendance = {};
      Season.setProgress(App.season, id, 'HG', 'R.1', '2026-09-09');
      Season.setProgress(App.season, id, 'HG', 'R.2', '2026-09-05');
      App.importChanged('TEST sign-offs');
    });
    App.showTab('attend');
    return id;
  });
  const review = page.locator('#signoffReview');
  // The panel holds the review until the leader confirms a season end (no dates are built in).
  const setEnd = async () => {
    await review.getByLabel('Season end').fill('2027-07-31');
    await review.getByRole('button', { name: 'Set end' }).click();
  };
  await t.test('Attendance opens the local review and unlisted dates require coverage', async () => {
    const before = await state();
    await openReviewFromValidate();
    assert.equal(await review.getByLabel('Club time zone').inputValue(), 'America/New_York');
    await setEnd();
    assert.match(await review.textContent(), /club night with no Present mark/);
    assert.match(await review.textContent(), /This date is not on the calendar\. Confirm the days without club/);      // N98: the reworded explanation (was "Club calendar coverage needs review")
    await review.getByRole('button', { name: 'Confirm coverage' }).click();
    assert.match(await review.textContent(), /non-club date/);
    await review.getByRole('button', { name: 'Close', exact: true }).click();
    assert.deepEqual(await state(), before);
  });
  await t.test('Progress review excludes unapplied edits and leaves the draft intact', async () => {
    await page.evaluate(id => App.showPerson(id, { sub: 'progress' }), child);
    const openReview = page.locator('#tab-validate [data-sign-review]');
    await openReviewFromValidate();
    await review.getByRole('button', { name: 'Close', exact: true }).click();
    await page.evaluate(id => App.showPerson(id, { sub: 'registration' }), child);
    assert.equal(await page.evaluate(() => App.isDraftView()), true);
    await page.evaluate(id => {
      Season.setProgress(App.season, id, 'HG', 'R.1', '');
      App.changed();
    }, child);
    const before = await state();
    assert.equal(before.pending, true);
    // Invoke the rendered Progress entry point while Registration holds the draft.
    await openReview.evaluate(button => button.click());
    await setEnd();
    assert.match(await review.textContent(), /Unapplied edits are excluded/);
    assert.match(await review.textContent(), /club night with no Present mark/);
    await review.getByRole('button', { name: 'Close', exact: true }).click();
    assert.deepEqual(await state(), before);
  });
  await t.test('the club time zone is saved in the data file and the default is stored as absence', async () => {
    // the Progress test above leaves a draft on the Person page: leaving it asks first, so discard that test-only draft
    await page.evaluate(() => App.showTab('attend'));
    const discard = page.getByRole('button', { name: 'Discard and continue' });
    if (await discard.count()) await discard.click();
    await openReviewFromValidate();
    await review.getByLabel('Club time zone').selectOption('system');
    assert.equal(await page.evaluate(() => App.season.config.timeZone), 'system');
    await review.getByLabel('Club time zone').selectOption('America/New_York');
    assert.equal(await page.evaluate(() => 'timeZone' in App.season.config), false);
    await review.getByRole('button', { name: 'Close', exact: true }).click();
  });
  await t.test('the Check-Ins panel says when it is not connected and disables finding sessions', async () => {
    await page.evaluate(() => { App.checkInsClient = null; App.showTab('attend'); });
    await openReviewFromValidate();
    assert.match(await review.locator('#checkInsStatus').textContent(), /Not connected to Planning Center/);
    assert.equal(await review.getByRole('button', { name: 'Find session times' }).isDisabled(), true);
    await review.getByRole('button', { name: 'Close', exact: true }).click();
  });
  await t.test('with a connection, the leader finds the session and compares it without writing anything', async () => {
    // The file's organization (Options), set before the snapshot. Identity links are not stored yet, so the check-in person stays unlinked.
    await page.evaluate(() => App.commitScope(() => { App.season.config.pcOrganizationId = '900'; App.changed(); }));
    const before = await state();
    await page.evaluate(id => {
      App.checkInsClient = { readPages: async (path, opts) => {
        if (path.includes('current_event_times')) {
          return { status: 'complete', rows: [{ type: 'EventTime', id: '500', attributes: { starts_at: '2026-09-10T00:00:00Z', name: 'Wed 6pm' } }].map(opts.project) };
        }
        return { status: 'complete', rows: [{ type: 'CheckIn', attributes: { kind: 'attendee' }, relationships: { person: { data: { type: 'Person', id: '10' } } } }].map(opts.project) };
      } };
    }, child);
    await page.evaluate(() => App.showTab('attend'));
    await openReviewFromValidate();
    assert.match(await review.locator('#checkInsStatus').textContent(), /Connected/);
    await setEnd();
    await review.locator('[name=checkEvent]').fill('400');
    await review.locator('[name=checkDate]').fill('2026-09-09');
    await review.getByRole('button', { name: 'Find session times' }).click();
    assert.match(await review.locator('#checkInsTimes').textContent(), /Wed 6pm/);
    await review.getByRole('button', { name: 'Compare selected session' }).click();
    assert.match(await review.locator('#checkInsResult').textContent(), /A check-in is not linked to anyone on this roster/);
    assert.doesNotMatch(await review.locator('#checkInsResult').textContent(), /Checked in, but no local Present mark/);
    assert.match(await review.locator('#checkInsResult').textContent(), /Nothing was changed/);
    await review.getByRole('button', { name: 'Close', exact: true }).click();
    assert.deepEqual(await state(), before);
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

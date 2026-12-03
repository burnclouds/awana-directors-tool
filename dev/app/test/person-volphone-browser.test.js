// N91: the volunteer phone on the Person tab. The card shows only for a volunteer; a typed number is saved as the primary phone (x_VolPhone, in the file) and is the one the volunteer list prints; Clear restores the Planning Center number.
// Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const ids = await page.evaluate(() => {
    const vol = App.master.people.find(p => Model.isVolunteer(p) && Model.isActive(p));
    const kid = App.master.people.find(p => Model.isClubber(p) && Model.isActive(p));
    return { vol: vol && vol[Model.X.ID], kid: kid[Model.X.ID] };
  });
  assert.ok(ids.vol, 'the test club has a volunteer');

  await t.test('the Volunteer phone card shows for a volunteer and not for a child', async () => {
    await page.evaluate(id => App.showPerson(id, { sub: 'registration' }), ids.vol);
    await page.waitForSelector('#volPhoneCard', { state: 'visible', timeout: 5000 });
    assert.equal(await page.locator('#volPhoneCard').isVisible(), true, 'the card is shown for a volunteer');
    await page.evaluate(id => App.showPerson(id), ids.kid);
    await page.waitForTimeout(300);      // the child opens on Progress, which hides the Registration part
    assert.equal(await page.locator('#volPhoneCard').isVisible(), false, 'no card for a child');
  });
  await t.test('a typed number is saved as the primary phone and is the one the volunteer list prints', async () => {
    await page.evaluate(id => App.showPerson(id), ids.vol);
    await page.fill('#volPhoneTyped', '(937) 555-0150');
    await page.click('[data-volphone-save]');
    await page.waitForTimeout(150);
    const saved = await page.evaluate(id => App.season.roster.people[id].v['x_VolPhone'], ids.vol);
    assert.equal(saved, '(937) 555-0150', 'saved in the file');
    const onList = await page.evaluate(() => { const r = Reports.LIST.find(x => x.id === 'volunteers'); return r.render({ master: App.master, settings: App.settings, calendar: App.calendar, opts: {} }); });
    assert.ok(onList.includes('(937) 555-0150'), 'the volunteer list shows the typed number');
    assert.ok(!/@/.test(onList), 'no email on the list');
  });
  await t.test('a number with fewer than 7 digits is not saved', async () => {
    await page.evaluate(id => App.showPerson(id), ids.vol);
    await page.fill('#volPhoneTyped', '555-01');
    await page.click('[data-volphone-save]');
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(id => App.season.roster.people[id].v['x_VolPhone'], ids.vol), '(937) 555-0150', 'the saved number is kept');
  });
  await t.test('Clear removes the typed number, so the card says none is typed', async () => {
    await page.evaluate(id => App.showPerson(id), ids.vol);
    await page.click('[data-volphone-clear]');
    await page.waitForTimeout(150);
    assert.equal(await page.locator('#volPhoneCard').textContent().then(x => /None typed here/.test(x)), true);
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

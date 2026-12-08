// N98: Review sign-off dates is on the Validate tab only; the season end and the confirmed coverage are saved in the file and last between openings;
// the dialog says what each action did. Invented TEST data only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const dlg = () => page.locator('#signoffReview');
  const status = () => page.locator('#signoffReviewStatus').textContent();

  await t.test('the button is on the Validate tab, and not on the Attendance bar or a child’s Progress page', async () => {
    assert.equal(await page.locator('#attendBar [data-sign-review]').count(), 0, 'not on the Attendance bar');
    await page.evaluate(() => App.showTab('options'));
    await page.evaluate(() => document.querySelector('[data-optsub="validate"]').click());
    await page.waitForSelector('#tab-validate [data-sign-review]', { state: 'visible', timeout: 5000 });
    const kid = await page.evaluate(() => App.master.people.find(p => Model.isClubber(p) && Model.isActive(p))[Model.X.ID]);
    await page.evaluate(id => App.showPerson(id), kid);
    await page.waitForTimeout(300);
    assert.equal(await page.locator('#personWrap [data-sign-review]').count(), 0, 'not on a child’s page');
  });
  await t.test('the season end is saved in the file and is still there after the dialog is closed and opened again', async () => {
    await page.evaluate(() => document.querySelector('#tab-validate [data-sign-review]').click());
    await dlg().waitFor({ state: 'visible' });
    await dlg().locator('input[name="seasonEnd"]').fill('2027-05-12');
    await dlg().getByRole('button', { name: 'Set end' }).click();
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => App.season.config.seasonEnd), '2027-05-12', 'saved in the file');
    assert.match(await status(), /Season end saved: 2027-05-12/, 'the dialog says so');
    await dlg().getByRole('button', { name: 'Close', exact: true }).click();
    await page.evaluate(() => document.querySelector('#tab-validate [data-sign-review]').click());
    await dlg().waitFor({ state: 'visible' });
    assert.doesNotMatch(await status(), /Enter a season end/, 'the season end is not asked for again');
    await dlg().getByRole('button', { name: 'Close', exact: true }).click();
  });
  await t.test('Confirm coverage says how many items were cleared, and an invalid range is refused with a reason', async () => {
    await page.evaluate(() => document.querySelector('#tab-validate [data-sign-review]').click());
    await dlg().waitFor({ state: 'visible' });
    await dlg().locator('input[name="coverageFrom"]').fill('2027-05-12');
    await dlg().locator('input[name="coverageThrough"]').fill('2026-09-09');
    await dlg().getByRole('button', { name: 'Confirm coverage' }).click();
    await page.waitForTimeout(150);
    const refusal = await status();
    assert.match(refusal, /From date on or before a Through date/, 'an invalid range is refused; status was: ' + refusal);
    assert.equal(await page.evaluate(() => App.season.config.coverageConfirmed), undefined, 'nothing saved for an invalid range');
    await dlg().locator('input[name="coverageFrom"]').fill('2026-09-09');
    await dlg().locator('input[name="coverageThrough"]').fill('2027-05-12');
    await dlg().getByRole('button', { name: 'Confirm coverage' }).click();
    await page.waitForTimeout(200);
    assert.match(await status(), /Coverage confirmed from 2026-09-09 through 2027-05-12\. \d+ items? cleared/, 'the result is said');
    assert.deepStrictEqual(await page.evaluate(() => App.season.config.coverageConfirmed), { from: '2026-09-09', through: '2027-05-12' });
    await dlg().getByRole('button', { name: 'Close', exact: true }).click();
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

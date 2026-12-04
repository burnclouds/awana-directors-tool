// N72 with the N71 gate off (the live build): the sign-off review still opens and works, and the Check-Ins panel is absent.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.evaluate(() => { App.planningCenterOn = false; });      // the live gate
  await page.evaluate(() => { App.showTab('options'); document.querySelector('[data-optsub="validate"]').click(); });
  const discard = page.getByRole('button', { name: 'Discard and continue' });
  if (await discard.count()) await discard.click();
  await page.waitForSelector('#tab-validate [data-sign-review]', { state: 'visible', timeout: 5000 });
  await page.click('#tab-validate [data-sign-review]');
  const review = page.locator('dialog[open]').last();
  await review.waitFor({ state: 'visible', timeout: 5000 });
  assert.equal(await review.locator('#checkInsPanel').count(), 0, 'no Check-Ins panel with the gate off');
  assert.equal(errors.length, 0, 'opening the review throws no page error: ' + errors.join(' | '));
  await review.getByRole('button', { name: 'Close', exact: true }).click();
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

// N93: with the Debug option on (the Bug button switch), a location code typed in the search box opens that place; with it off, the code is not treated as a location.
// Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const code = await page.evaluate(() => LocationCode.encode({ tab: 'roster' }));
  const openSearchWith = async text => {
    await page.evaluate(() => App.showTab('options'));
    await page.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    await page.keyboard.press('/');
    await page.waitForSelector('#gSearchQ');
    await page.fill('#gSearchQ', text);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
  };

  await t.test('with Debug on, a location code in the search box opens its place', async () => {
    await page.evaluate(() => { App.season.config.bugButton = true; });
    await openSearchWith(code);
    assert.equal(await page.evaluate(() => App.tab), 'roster', 'the place is opened');
    assert.equal(await page.isVisible('#gSearchQ'), false, 'the search closes');
  });
  await t.test('with Debug off, the same text is not opened as a location', async () => {
    await page.evaluate(() => { delete App.season.config.bugButton; App.showTab('options'); });
    await openSearchWith(code);
    assert.equal(await page.evaluate(() => App.tab), 'options', 'the place is not opened');
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

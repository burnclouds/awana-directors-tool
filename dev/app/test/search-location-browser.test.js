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
  await t.test('Search opens an issued AW1 code', async () => {
    await openSearchWith('AW1.eyJ0YWIiOiJyb3N0ZXIifQ');
    assert.equal(await page.evaluate(() => App.tab), 'roster');
  });
  for (const [tab, selector] of [
    ['roster', '#rosterWrap table thead th:nth-child(2) button'],
    ['attend', '#attRoom'],
    ['reports', '#btnPrint'],
    ['stats', '[data-loc="stats.sections"] button[data-sub="progress"]']
  ]) {
    await t.test('a clicked ' + tab + ' target reopens through Search and Debug', async () => {
      await page.evaluate(tab => { App.syncBugButton(); App.showTab(tab); }, tab);
      if (tab === 'stats') await page.click(selector);
      await page.click('#btnBugMode');
      await page.click(selector);
      const value = await page.inputValue('#shareLocationCode');
      assert.match(value, /^AW2\./);
      await page.click('#shareLocationClose');
      for (const via of ['search', 'debug']) {
        if (tab === 'stats') {
          await page.evaluate(() => App.showTab('stats'));
          await page.click('[data-loc="stats.sections"] button[data-sub="attendance"]');
        }
        await page.evaluate(() => document.querySelectorAll('.flashflag').forEach(el => el.classList.remove('flashflag')));
        if (via === 'search') await openSearchWith(value);
        else {
          await page.evaluate(() => App.showTab('debug'));
          await page.fill('#dbgLocationCode', value);
          await page.click('#dbgLocationForm button');
        }
        assert.equal(await page.evaluate(() => App.tab), tab);
        assert.equal(await page.locator(selector + '.flashflag').count(), 1);
        assert.equal(await page.locator('.flashflag').count(), 1);
        if (tab === 'stats') assert.equal(await page.getAttribute(selector, 'aria-pressed'), 'true');
      }
    });
  }
  await t.test('with Debug off, the same text is not opened as a location', async () => {
    await page.evaluate(() => { delete App.season.config.bugButton; App.showTab('options'); });
    await openSearchWith(code);
    assert.equal(await page.evaluate(() => App.tab), 'options', 'the place is not opened');
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

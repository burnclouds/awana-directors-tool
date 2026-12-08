// Silver 1 sign-offs span two emblems, with one award box under the last part. Invented test club only.
// Usage: NODE_PATH=<dir with playwright> node test/tnt-silver-box-browser.test.js
const { open } = require('./lib/app-page');
(async () => {
  const t = await open(), { page, assert } = t;
  await t.test('Silver 1 has one award box under Red Emblem 1 and earns it after all five sign-offs', async () => {
    const pick = await page.evaluate(() => {
      const season = App.season;
      for (const person of App.master.people) {
        if (!Model.isActive(person) || Model.groupOf(Model.room(person)) !== 'T&T') continue;
        const id = person[Model.X.ID], book = Season.childBook(season, id) || Season.bookOrder(season, 'T&T')[0];
        if ((season.doneBooks[id] || []).includes(book)) continue;
        const award = book + ' Silver 1';
        if (!Season.awardLedger(season, id, 'T&T', App.calendar).some(r => r.award === award)) return { id, book, award };
      }
      return null;
    });
    assert(pick, 'the TEST data has a T&T child with Silver 1 still to earn');
    const date = '2026-11-18';
    const setSections = sections => page.evaluate(({ id, book, sections }) => {
      for (const [section, value] of Object.entries(sections)) {
        Season.setProgress(App.season, id, book, 'SV1.' + section, value);
      }
      App.showTab('person'); App.showPerson(id, { sub: 'progress' });
    }, { ...pick, sections });
    await setSections({ '1.1': '', '1.2': date, '1.3': date, '1.4': date, '1.5': date });

    const sheet = page.locator('#progressWrap');
    const rowWith = key => sheet.locator('.tnt-row').filter({ has: page.locator(`input[data-key="${key}"]`) });
    const blueEmblem = rowWith('BE1.1.1');
    const redEmblem = rowWith('RE1.1.6');
    const silverIn = emblem => emblem.locator('..').locator('.tnt-extra').filter({ has: page.locator('input[data-key^="SV1."]') });
    const firstPart = silverIn(blueEmblem), lastPart = silverIn(redEmblem);
    const dateBoxes = row => row.locator('input[type=date][data-key]').evaluateAll(inputs => inputs.map(input => [input.dataset.key, input.value]));
    const silverBox = lastPart.locator('.pgive');
    await blueEmblem.waitFor({ state: 'visible' });
    assert.deepStrictEqual((await dateBoxes(blueEmblem)).map(([key]) => key), ['BE1.1.1', 'BE1.1.2', 'BE1.1.3']);
    assert(await blueEmblem.locator('.pgive input[type=date][data-gaward][data-gblock="BE1"]').isVisible(), 'Blue Emblem 1 keeps its own award box');

    const checkPlacement = async () => {
      assert.strictEqual(await firstPart.locator('.pgive').count(), 0, 'no Silver 1 box under Blue Emblem 1');
      assert.strictEqual(await sheet.locator('input[type=date][data-gaward][data-gblock="SV1"]').count(), 1, 'one Silver 1 award box on the sheet');
      assert(await silverBox.locator('input[type=date][data-gaward][data-gblock="SV1"]').isVisible(), 'Silver 1 box is under Red Emblem 1');
    };
    const checkCompletion = async complete => {
      for (const part of [firstPart, lastPart]) {
        assert.strictEqual((await part.locator('.plabel').textContent()).includes('✓'), complete, 'each Silver 1 check reflects all five sign-offs');
        assert.strictEqual(/\bearned\b/.test(await part.locator('.pawards').textContent()), complete, 'Silver 1 earned label matches completion');
      }
      const earned = await page.evaluate(({ id, award }) => {
        return Season.awardLedger(App.season, id, 'T&T', App.calendar).find(r => r.award === award)?.earned || '';
      }, pick);
      assert.strictEqual(earned, complete ? date : '', 'the ledger earns Silver 1 only with all five sign-offs');
      assert.strictEqual(await silverBox.locator('input[data-aaward]').count(), Number(complete), 'Announced appears when earned');
      assert.strictEqual(await silverBox.locator('input[data-hold]').count(), Number(complete), 'Hold appears when earned');
    };

    assert.deepStrictEqual(await dateBoxes(firstPart), [['SV1.1.1', ''], ['SV1.1.2', date], ['SV1.1.3', date]]);
    assert.deepStrictEqual(await dateBoxes(lastPart), [['SV1.1.4', date], ['SV1.1.5', date]]);
    await checkPlacement();
    await checkCompletion(false);

    await setSections({ '1.1': date });
    await checkPlacement();
    await checkCompletion(true);
  });
  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

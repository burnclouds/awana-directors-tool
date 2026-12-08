// N101: a Blue Jewel earned but not yet announced and given shows as a green box; once announced and given it does not. Invented test club only.
// Usage: NODE_PATH=<dir with playwright> node test/bluejewel-earned-look-browser.test.js
const { open } = require('./lib/app-page');
(async () => {
  const t = await open(), { page, assert } = t;
  // A Sparks child and a slot with no jewel yet (the TEST data already has some earned, announced and given).
  const setup = () => page.evaluate(() => {
    const season = App.season, person = k => App.master.people.find(p => p['x_ClubberID'] === k);
    for (const id of Object.keys(season.roster.people)) {
      if (!person(id) || Model.groupOf(Model.room(person(id))) !== 'Sparks') continue;
      const book = Season.childBook(season, id) || Season.bookOrder(season, 'Sparks')[0];
      const ledger = Season.awardLedger(season, id, 'Sparks', App.calendar);
      for (let n = 1; n <= 4; n++) if (!ledger.some(r => r.award === book + ' Blue Jewel ' + n)) return { id, book, n };
    }
    return null;
  });
  const showEarnedJewel = async () => {
    const pick = await setup();
    assert(pick, 'the TEST data has a Sparks child with a free Blue Jewel slot');
    const { id, book, n } = pick;
    await page.evaluate(([id, book, n]) => {
      Season.grantBlue(App.season, id, book, n, '2026-11-18', 'TEST');
      App.showTab('person'); App.showPerson(id, { sub: 'progress' });
    }, [id, book, n]);
    await page.locator('.bjblock .pcell').nth(n - 1).waitFor({ state: 'visible' });
    return pick;
  };
  await t.test('an earned Blue Jewel box is green until it is announced and given', async () => {
    const { id, book, n } = await showEarnedJewel();
    const first = await page.evaluate(n => { const c = [...document.querySelectorAll('.bjblock .pcell')][n - 1]; return c ? { green: c.classList.contains('jearned'), date: c.querySelector('input[type=date]')?.value } : null; }, n);
    assert(first && first.date === '2026-11-18', 'the granted jewel shows its date: ' + JSON.stringify(first));
    assert.strictEqual(first.green, true, 'earned but not announced or given is green');
    await page.evaluate(([id, book, n]) => {
      const name = book + ' Blue Jewel ' + n;
      Season.setAnnounced(App.season, id, name, '2026-11-18');
      Season.setGiven(App.season, id, name, '2026-11-18');
      App.showPerson(id, { sub: 'progress' });
    }, [id, book, n]);
    await page.waitForTimeout(500);
    const done = await page.evaluate(n => [...document.querySelectorAll('.bjblock .pcell')][n - 1].classList.contains('jearned'), n);
    assert.strictEqual(done, false, 'announced and given is not green');
  });
  await t.test('an earned Blue Jewel uses the green colors for light and dark schemes', async () => {
    const { n } = await showEarnedJewel();
    const cell = page.locator('.bjblock .pcell').nth(n - 1).and(page.locator('.pcell.jearned'));
    const colors = () => cell.evaluate(el => {
      const style = getComputedStyle(el);
      return {
        background: style.backgroundColor,
        border: style.borderTopColor,
        label: getComputedStyle(el.querySelector('.pitem')).color,
      };
    });
    await page.emulateMedia({ colorScheme: 'light' });
    const light = await colors();
    assert.deepStrictEqual(light, { background: 'rgb(223, 243, 228)', border: 'rgb(46, 125, 50)', label: 'rgb(27, 31, 36)' },
      'light Blue Jewel colors: ' + JSON.stringify(light));
    await page.emulateMedia({ colorScheme: 'dark' });
    const dark = await colors();
    assert.deepStrictEqual(dark, { background: 'rgb(27, 45, 34)', border: 'rgb(111, 212, 138)', label: 'rgb(111, 212, 138)' },
      'dark Blue Jewel colors: ' + JSON.stringify(dark));
  });
  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

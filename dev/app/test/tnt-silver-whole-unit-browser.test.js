// N105: a T&T Silver unit is done when all its sections are dated; only its last part shows the Given box. Invented test club only.
// Usage: NODE_PATH=<dir with playwright> node test/tnt-silver-whole-unit-browser.test.js
const { open } = require('./lib/app-page');
(async () => {
  const t = await open(), { page, assert } = t;
  await t.test('Silver 2 shows its check only when all seven sections are dated and has one Given box', async () => {
    const pick = await page.evaluate(() => {
      const season = App.season, person = k => App.master.people.find(p => p['x_ClubberID'] === k);
      for (const id of Object.keys(season.roster.people)) {
        if (!person(id) || Model.groupOf(Model.room(person(id))) !== 'T&T') continue;
        const book = Season.childBook(season, id) || Season.bookOrder(season, 'T&T')[0];
        if (!Season.awardLedger(season, id, 'T&T', App.calendar).some(r => r.award === book + ' Silver 2')) return { id, book };
        return { id, book };
      }
      return null;
    });
    assert(pick, 'the TEST data has a T&T child');
    const { id, book } = pick;
    const setSections = (items) => page.evaluate(([id, book, items]) => {
      items.forEach(i => Season.setProgress(App.season, id, book, 'SV2.' + i, '2026-11-18'));
      App.showTab('person'); App.showPerson(id, { sub: 'progress' });
    }, [id, book, items]);
    // All Silver 2 parts on the sheet: any part with a check, and the number of Given boxes across them.
    const silverRow = () => page.evaluate(() => {
      const rows = [...document.querySelectorAll('#progressWrap .tnt-row')].filter(r => /^Silver 2/.test((r.querySelector('.plabel') || {}).textContent || ''));
      return rows.length ? { parts: rows.length, done: rows.some(r => /✓/.test(r.querySelector('.plabel').textContent)), boxes: rows.reduce((n, r) => n + r.querySelectorAll('.prow').length, 0) } : null;
    });
    await page.evaluate(([id, book]) => {
      ['2.5', '2.6', '2.7'].forEach(i => Season.setProgress(App.season, id, book, 'SV2.' + i, ''));
    }, [id, book]);
    await setSections(['2.1', '2.2', '2.3', '2.4']); await page.waitForTimeout(400);
    const part1 = await silverRow();
    assert(part1, 'a Silver 2 row is drawn');
    assert.strictEqual(part1.done, false, 'four of seven sections is not a check: ' + JSON.stringify(part1));
    await setSections(['2.5', '2.6', '2.7']); await page.waitForTimeout(400);
    const all = await silverRow();
    assert.strictEqual(all.done, true, 'all seven sections is a check: ' + JSON.stringify(all));
    assert.strictEqual(all.parts, 2, 'Silver 2 spans two emblem sections');
    assert.strictEqual(all.boxes, 1, 'Silver 2 has one Given box across both parts');
  });
  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

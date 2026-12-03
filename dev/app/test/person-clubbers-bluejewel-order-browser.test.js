// N103: the Person tab opens on Clubbers only. N104: on a Sparks sheet the Blue Jewels row sits right under the Wings block (Red Jewel 1). Invented test club only.
// Usage: NODE_PATH=<dir with playwright> node test/person-clubbers-bluejewel-order-browser.test.js
const { open } = require('./lib/app-page');
(async () => {
  const t = await open(), { page, assert } = t;
  await t.test('the Person tab shows Clubbers only by default', async () => {
    await page.evaluate(() => App.showTab('person')); await page.waitForTimeout(300);
    assert.strictEqual(await page.inputValue('#peRole'), 'kid', 'the role filter starts on clubbers');
  });
  await t.test('on a Sparks sheet the Blue Jewels row follows the Red Jewel 1 block', async () => {
    const found = await page.evaluate(() => {
      const season = App.season, person = k => App.master.people.find(p => p['x_ClubberID'] === k);
      const id = Object.keys(season.roster.people).find(k => person(k) && Model.groupOf(Model.room(person(k))) === 'Sparks');
      if (!id) return null;
      App.showTab('person'); App.showPerson(id, { sub: 'progress' });
      return id;
    });
    assert(found, 'the TEST data has a Sparks child');
    await page.waitForTimeout(500);
    const order = await page.evaluate(() => [...document.querySelectorAll('#progressWrap .pblock')].map(b => (b.querySelector('.plabel') || {}).textContent || '').map(s => s.replace(/[✓]/g, '').trim()));
    const jewel = order.findIndex(l => /^Blue Jewels/.test(l));
    const red = order.findIndex(l => /^Red Jewel 1/.test(l));
    assert(jewel >= 0, 'the Blue Jewels row is drawn: ' + JSON.stringify(order));
    assert(red >= 0 && jewel === red + 1, 'the Blue Jewels row is right after Red Jewel 1: ' + JSON.stringify(order));
  });
  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

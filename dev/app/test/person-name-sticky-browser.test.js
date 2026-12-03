// N102: the child's name stays at the top of the progress sheet while the sheet scrolls. Invented test club only.
// Usage: NODE_PATH=<dir with playwright> node test/person-name-sticky-browser.test.js
const { open } = require('./lib/app-page');
(async () => {
  const t = await open(), { page, assert } = t;
  await page.setViewportSize({ width: 1280, height: 500 });
  await t.test('the name heading stays at the top of the sheet while it scrolls', async () => {
    const id = await page.evaluate(() => {
      const k = Object.keys(App.season.roster.people).find(x => App.season.roster.people[x].uuid && App.master.people.find(p => p['x_ClubberID'] === x));
      App.showTab('person'); App.showPerson(k, { sub: 'progress' }); return k;
    });
    assert(id, 'the TEST data has a child');
    await page.waitForTimeout(500);
    const before = await page.evaluate(() => document.querySelector('#progressWrap .pstick').getBoundingClientRect().top);
    await page.evaluate(() => { window.scrollTo(0, 300); document.querySelector('#progressWrap .prfoot, #progressWrap').scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => {
      const h = document.querySelector('#progressWrap .pstick'), r = h.getBoundingClientRect();
      return { top: r.top, text: h.textContent, scrolled: window.scrollY > 0 || document.querySelector('#progressWrap').getBoundingClientRect().top < 0 };
    });
    assert(after.text.trim().length > 0, 'the heading shows the child name');
    assert(after.scrolled, 'the page scrolled');
    // Pinned: it is still on screen, and it moved up less than the sheet did (it floats instead of scrolling away).
    assert(after.top >= 0 && after.top < 200, 'the heading is still on screen: ' + JSON.stringify(after));
    assert(after.top < before, 'the heading moved up less than the sheet did (floats): ' + before + ' -> ' + after.top);
  });
  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

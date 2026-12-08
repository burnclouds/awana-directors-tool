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
    // The name now sits in the sticky top block with the sub-tabs (#peSub), above the sheet; there is no separate name row on the sheet.
    const before = await page.evaluate(() => document.querySelector('.personTop').getBoundingClientRect().top - document.querySelector('main').getBoundingClientRect().top);
    assert.strictEqual(await page.evaluate(() => document.querySelectorAll('#progressWrap .pstick').length), 0, 'no name row on the sheet');
    await page.evaluate(() => { window.scrollTo(0, 300); document.querySelector('#progressWrap .prfoot, #progressWrap').scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(200);
    const after = await page.evaluate(() => {
      const h = document.querySelector('.personTop'), r = h.getBoundingClientRect();
      // The page scrolls inside <main>, so the header is stuck when it sits at the top of <main> (not of the window).
      return { top: r.top - document.querySelector('main').getBoundingClientRect().top, text: document.querySelector('#peSub h2')?.textContent || '', scrolled: document.querySelector('main').scrollTop > 0 || document.querySelector('#progressWrap').getBoundingClientRect().top < 0 };
    });
    assert(after.text.trim().length > 0, 'the heading shows the child name');
    assert(after.scrolled, 'the page scrolled');
    // Pinned: it is still on screen, and it moved up less than the sheet did (it floats instead of scrolling away).
    assert(after.top >= -1 && after.top < 3, 'the heading is stuck at the top of the scroller: ' + JSON.stringify(after));
    assert(await page.evaluate(() => document.querySelector('main').scrollTop) > 200, 'the sheet scrolled a long way under the pinned header');
    assert(before >= -1 && before < 3, 'the header starts at the top of the scroller: ' + before);
  });
  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

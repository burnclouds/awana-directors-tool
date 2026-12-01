// N95 on the real To do list: a note with a long child name and a long Where trail, at 390 wide (phone) and 1280 wide.
// The To do tab opens after a Planning Center export is imported, so this imports the invented TEST export. Invented TEST data only.
const path = require('path'), fs = require('fs');
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const td = path.join(__dirname, '..', '..', 'test-data');
  const EXPORT = path.join(td, '20261103 -- demo-club-2026-27 TEST.csv');
  await page.setInputFiles('#fileAny', [EXPORT]);
  await page.waitForSelector('#review:not([hidden])', { timeout: 15000 }).catch(() => {});
  // the To do tab needs the export imported; open it now
  await page.evaluate(() => App.showTab('todo'));
  await page.waitForSelector('.flagcard', { timeout: 15000 });

  // a note on a long Where trail for a child with a long name
  await page.evaluate(() => {
    const p = App.master.people.find(x => Model.isClubber(x));
    App.addFlag({ level: 'element', kid: p[Model.X.ID], tab: 'person', trail: ['Person', 'Progress', 'Rank', 'Kindergarten and first-grade long section heading that goes on', 'Reading the very long label of this item'], label: 'Reading', note: 'TEST note for layout', rowIndex: 0 });
  });
  await page.evaluate(() => App.showTab('todo')); await page.evaluate(() => App.refresh());
  await page.waitForFunction(() => [...document.querySelectorAll('.flagcard tr[data-flag]')].some(r => /TEST note for layout/.test(r.textContent)), null, { timeout: 15000 });

  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 }); await page.waitForTimeout(200);
    const m = await page.evaluate(() => {
      const row = [...document.querySelectorAll('.flagcard tr[data-flag]')].find(r => /TEST note for layout/.test(r.textContent));
      const card = row.closest('.flagcard'), where = row.cells[1], last = row.cells[row.cells.length - 1];
      const cardR = card.getBoundingClientRect();
      const buttonsRight = Math.max(...[...last.querySelectorAll('button')].map(b => b.getBoundingClientRect().right));
      // a broken word shows as a tall, narrow cell: count lines by height over line-height
      const lh = parseFloat(getComputedStyle(where).lineHeight) || 16, lines = Math.round(where.getBoundingClientRect().height / lh);
      return { whereWidth: where.getBoundingClientRect().width, lines, wrap: getComputedStyle(where).overflowWrap, buttonsInCard: buttonsRight <= cardR.right + 1, sideways: document.documentElement.scrollWidth > window.innerWidth, fontPx: parseFloat(getComputedStyle(where).fontSize) };
    });
    assert.ok(m.whereWidth >= 10 * m.fontPx, width + ' wide: the Where column is usable (' + Math.round(m.whereWidth) + 'px)');
    assert.equal(m.wrap, 'break-word', width + ' wide: words wrap at spaces');
    assert.ok(m.lines <= 8, width + ' wide: the Where place does not run to many short lines (' + m.lines + ')');
    assert.ok(m.buttonsInCard, width + ' wide: the buttons stay inside the card');
    assert.equal(m.sideways, false, width + ' wide: no sideways scroll');
  }
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

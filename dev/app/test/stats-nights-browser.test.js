// Statistics time frame (N94) and Night by night (S15) in a real browser: the three frame buttons, the Night by night figures following them, the choice surviving a redraw, the points table by quarter, and the printed report.
// Invented test club only. Usage: NODE_PATH=<dir with playwright> node test/stats-nights-browser.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), td = path.join(app, '..', 'test-data');
const DATA = path.join(td, fs.readdirSync(td).find(f => /TEST.*\.json$/.test(f)));
let passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }

(async () => {
  const browser = await chromium.launch(), url = 'file://' + path.join(app, 'index.html');
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 900 } }), page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.clock.setFixedTime(new Date('2026-11-16T12:00:00'));
  await page.goto(url); await page.setInputFiles('#splashFiles', [DATA]); await page.waitForFunction(() => /\d+ active/.test(document.getElementById('status').textContent));
  await page.evaluate(() => document.querySelector('.tabs button[data-tab="stats"]').click()); await page.waitForTimeout(400);
  // the Night by night table: rows of [label, children, adults]
  const table = () => page.$$eval('#statsWrap h3', hs => { const h = hs.find(x => /Night by night/.test(x.textContent)); const t = h && (h.nextElementSibling && h.nextElementSibling.querySelector('table') || h.parentElement.querySelector('table')); return t ? [...t.querySelectorAll('tr')].map(r => [...r.children].map(c => c.textContent.trim())) : null; });
  const frameButtons = () => page.$$eval('#statsWrap .statspan button', b => b.map(x => x.textContent));
  const pressed = () => page.$$eval('#statsWrap .statspan button', b => b.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.textContent));
  const clickFrame = async label => { await page.evaluate(l => [...document.querySelectorAll('#statsWrap .statspan button')].find(b => b.textContent === l).click(), label); await page.waitForTimeout(200); };

  await test('the frame control sits above the sections with the three frames, Club year to date pressed by default', async () => {
    assert.deepStrictEqual(await frameButtons(), ['This quarter', 'Club year to date', 'All time to date']);
    assert.deepStrictEqual(await pressed(), ['Club year to date']);
  });
  await test('the Night by night heading is there and the old Q1–Q4 buttons are gone', async () => {
    assert(await page.$eval('#statsWrap', el => /Night by night: children and adults/.test(el.textContent)), 'heading');
    assert(!(await page.$$('#statsWrap button[data-span]')).length, 'no span buttons');
  });
  await test('the table has Figure, Children, Adults and the eight rows in order', async () => {
    const t = await table(); assert(t, 'table found');
    assert.deepStrictEqual(t[0], ['Figure', 'Children', 'Adults']);
    assert.deepStrictEqual(t.slice(1).map(r => r[0]), ['Nights counted', 'Highest', 'Lowest', 'Average (mean)', 'Median', 'Mode', 'Standard deviation (population, σ)', 'Standard deviation (sample, s)']);
  });
  await test('TEST data: 7 children nights for the club year; adults show that none are marked', async () => {
    const t = await table();
    assert.strictEqual(t[1][1], '7', 'nights counted for children');
    assert(/No adults marked/.test(t[1][2]), 'adults column explains');
  });
  await test('This quarter: shows its own figures, or says no club night has been held in it yet (the quarter of the latest club night on or before today)', async () => {
    await clickFrame('This quarter');
    assert.deepStrictEqual(await pressed(), ['This quarter'], 'the frame stays pressed');
    const t = await table(), msg = await page.$eval('#statsWrap', el => el.textContent);
    if (t) assert(t[1][1] !== undefined, 'a figure is shown');
    else assert(/No club night has been held in|No attendance has been marked/.test(msg), 'a message is shown: ' + msg.slice(0, 120));
    await clickFrame('Club year to date');
    assert.strictEqual((await table())[1][1], '7', 'the year figure comes back');
  });
  await test('All time to date: same figure on TEST data, since nothing is after today', async () => {
    await clickFrame('All time to date');
    assert.deepStrictEqual(await pressed(), ['All time to date']);
    assert.strictEqual((await table())[1][1], '7');
    await clickFrame('Club year to date');
  });
  await test('the chosen frame survives a redraw', async () => {
    await clickFrame('All time to date');
    await page.evaluate(() => App.refresh()); await page.waitForTimeout(300);
    assert.deepStrictEqual(await pressed(), ['All time to date'], 'still All time to date after refresh');
    await clickFrame('Club year to date');
  });
  await test('the frame buttons do not change the section (sub-tab) pressed', async () => {
    const before = await page.$$eval('#statsWrap .statsubs button', b => b.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.textContent));
    await clickFrame('All time to date');
    assert.deepStrictEqual(await page.$$eval('#statsWrap .statsubs button', b => b.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.textContent)), before);
    await clickFrame('Club year to date');
  });
  await test('Points leaders show Q1 to Q4 and Year to date, whatever the frame', async () => {
    await page.evaluate(() => document.querySelector('#statsWrap .statsubs button[data-sub="progress"]').click()); await page.waitForTimeout(200);
    const head = await page.$$eval('#statsWrap h4', hs => hs.map(h => h.textContent));
    assert(head.includes('Points leaders, by quarter'), 'points heading: ' + head.join(' | '));
    const cols = await page.evaluate(() => { const h = [...document.querySelectorAll('#statsWrap h4')].find(x => /Points leaders/.test(x.textContent)); return [...h.nextElementSibling.querySelectorAll('th')].map(t => t.textContent.trim()); });
    assert.deepStrictEqual(cols.slice(3), ['Q1', 'Q2', 'Q3', 'Q4', 'Year to date']);
    await clickFrame('All time to date');
    const cols2 =await page.evaluate(() => { const h = [...document.querySelectorAll('#statsWrap h4')].find(x => /Points leaders/.test(x.textContent)); return [...h.nextElementSibling.querySelectorAll('th')].map(t => t.textContent.trim()); });
    assert.deepStrictEqual(cols2, cols, 'the points table does not change with the frame');
    await clickFrame('Club year to date');
    await page.evaluate(() => document.querySelector('#statsWrap .statsubs button[data-sub="attendance"]').click()); await page.waitForTimeout(200);
  });
  await test('Night by night columns stay fixed across frames and every cell fits at 1280 and 390 px (N92)', async () => {
    const originalViewport = page.viewportSize();
    const [originalFrame] = await pressed();
    const frames = await frameButtons();
    try {
      for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
        await page.setViewportSize(viewport);
        const populated = [];
        for (const frame of frames) {
          await clickFrame(frame);
          const context = viewport.width + ' px, ' + frame;
          assert.deepStrictEqual(await pressed(), [frame], context);
          const layout = await page.$eval('#statsWrap', root => {
            const table = root.querySelector('table.nightstats');
            if (!table) {
              const message = root.querySelector('[data-loc="stats.nightFigures"] > p.status, :scope > p.status');
              return { empty: message && message.textContent.trim().toLowerCase() };
            }
            return {
              widths: [...table.querySelectorAll('th')].map(cell => cell.getBoundingClientRect().width),
              overflow: [...table.querySelectorAll('th, td')]
                .filter(cell => cell.scrollWidth > cell.clientWidth)
                .map(cell => cell.textContent.trim() + ' (' + cell.scrollWidth + ' > ' + cell.clientWidth + ')')
            };
          });
          if (!layout.widths) {
            const label = frame.toLowerCase();
            assert([
              'no club night has been held in ' + label + ' yet.',
              'no attendance has been marked on a club night in ' + label + ' yet, so there is nothing to total.'
            ].includes(layout.empty), context + ': unexpected empty state: ' + layout.empty);
            continue;
          }
          assert.strictEqual(layout.widths.length, 3, context + ': header count');
          assert.deepStrictEqual(layout.overflow, [], context + ': overflowing cells: ' + layout.overflow.join(', '));
          populated.push(layout.widths);
        }
        assert(populated.length >= 2, viewport.width + ' px: expected at least two populated frames');
        for (let column = 0; column < 3; column++) {
          const widths = populated.map(row => row[column]);
          assert(Math.max(...widths) - Math.min(...widths) <= 1,
            viewport.width + ' px, column ' + (column + 1) + ' widths: ' + widths.join(', '));
        }
      }
    } finally {
      await page.setViewportSize(originalViewport);
      await clickFrame(originalFrame);
    }
  });
  await test('a phone (375 wide): frame buttons are at least 44px tall, and no sideways page scroll', async () => {
    await page.setViewportSize({ width: 375, height: 667 }); await page.waitForTimeout(250);
    const h = await page.$$eval('#statsWrap .statspan button', b => b.map(x => x.getBoundingClientRect().height));
    assert(h.every(x => x >= 43.5), 'heights ' + h.join(','));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll');
    await page.setViewportSize({ width: 1280, height: 900 });
  });
  await test('the printable Statistics report carries the Night by night heading', async () => {
    const html = await page.evaluate(() => { App.showReport('statistics'); return document.body.innerHTML; });
    assert(/Night by night: children and adults/.test(html), 'printable report has the heading');
    await page.evaluate(() => document.querySelector('.report-close, #btnReportClose') && document.querySelector('.report-close, #btnReportClose').click());
  });
  await test('no stray commas between the Night by night heading and its table, on screen and in the printed report', async () => {
    const stray = await page.evaluate(() => {
      const bad = []; const scan = root => root.querySelectorAll('.scroll').forEach(w => { const prev = w.previousSibling; if (prev && prev.nodeType === 3 && /,/.test(prev.textContent.trim())) bad.push(prev.textContent); w.childNodes.forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) bad.push(n.textContent); }); });
      scan(document.getElementById('statsWrap')); App.showReport('statistics'); scan(document.getElementById('report')); return bad;
    });
    assert.deepStrictEqual(stray, [], 'stray text next to a table: ' + JSON.stringify(stray));
  });
  for (const [w, h] of [[1280, 900], [390, 844]]) {
    await test('a volunteer-only club night does not change "Nights counted" on Statistics (CR-09), at ' + w + ' wide', async () => {
      await page.setViewportSize({ width: w, height: h });
      await page.evaluate(() => { const b = document.querySelector('#report-close, .report-close, #btnReportClose'); if (b) b.click(); document.querySelector('.tabs button[data-tab="stats"]').click(); }); await page.waitForTimeout(350);
      const nights = () => page.evaluate(() => { const t = document.querySelector('#statsWrap table.nightstats'); const row = t && [...t.querySelectorAll('tr')].find(r => /Nights counted/.test(r.textContent)); return row ? row.children[1].textContent.trim() : null; });
      const before = await nights(); assert(before, 'the figure is there');
      const night = await page.evaluate(() => { const free = Object.keys(Season.counted(App.calendar)).sort().find(d => !App.season.attendance[d]); const v = App.master.people.find(p => Model.isVolunteer(p) && Model.isActive(p))[Model.X.ID]; App.season.attendance[free] = { [v]: { a: 1 } }; App.refresh(); return free; });
      await page.waitForTimeout(350); const after = await nights(); assert.strictEqual(after, before, 'Nights counted moved from ' + before + ' to ' + after);
      await page.evaluate(d => { delete App.season.attendance[d]; App.refresh(); }, night);
    });
  }
  await test('no page errors', async () => { assert.deepStrictEqual(errs, []); });

  await browser.close(); console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);
})();

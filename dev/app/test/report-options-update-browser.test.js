// Report options: Update applies the changes and keeps Options open; the strip margin choice reaches the page style.
// Invented test club only. Usage: NODE_PATH=<dir with playwright> node test/report-options-update-browser.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), td = path.join(app, '..', 'test-data'), DATA = path.join(td, fs.readdirSync(td).find(f => /TEST.*\.json$/.test(f)));
let passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
setTimeout(() => { console.log('timed out'); process.exit(2); }, 170000).unref();
(async () => {
  const browser = await chromium.launch(), url = 'file://' + path.join(app, 'index.html');
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } }), page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(url); await page.evaluate(() => { App.today = () => '2026-11-18'; }); await page.setInputFiles('#splashFiles', [DATA]); await page.waitForFunction(() => /\d+ active/.test(document.getElementById('status').textContent));
  await page.evaluate(() => { const s = App.season, M = Model; App.master.people.filter(p => M.isActive(p) && M.isClubber(p) && M.groupOf(M.room(p)) === 'Sparks').slice(0, 4).forEach(p => Season.addAward(s, '2026-10-21', p[M.X.ID], 'Test Award 1')); App.commitScope(() => App.touch()); });
  await page.evaluate(() => { App.showTab('reports'); App.showReport('handOut'); App.reportOptions({ group: '', room: '' }); }); await page.waitForTimeout(500);
  await page.click('#btnReportOptions'); await page.waitForTimeout(200);

  await test('the strip margin choice offers 0, 0.1, 0.15 and 0.2 in and defaults to 0.2 in', async () => {
    assert.strictEqual(await page.isVisible('#oStripMargin'), true, 'visible');
    assert.deepStrictEqual(await page.$$eval('#oStripMarginSel option', o => o.map(x => x.value)), ['0in', '0.1in', '0.15in', '0.2in']);
    assert.strictEqual(await page.inputValue('#oStripMarginSel'), '0.2in');
  });
  await test('Update applies a change and keeps Options open, with the new message', async () => {
    await page.selectOption('#oStripMarginSel', '0.1in'); await page.waitForTimeout(100);
    assert.match(await page.textContent('#reportOptionsNote'), /Click Update to show these changes here, or Close/);
    await page.click('#pgUpdate'); await page.waitForTimeout(400);
    assert.strictEqual(await page.evaluate(() => document.getElementById('reportOptions').open), true, 'dialog still open');
    assert.match(await page.textContent('#reportOptionsNote'), /Shown\. Change more options/);
    assert.match(await page.evaluate(() => document.getElementById('pageStyle').textContent), /margin: 0\.1in/, 'page margin is 0.1in');
    assert.match(await page.textContent('#reportPageOptions'), /page/, 'the page list is still in Options after Update');
  });
  await test('Update applies the smaller page at zero and returns to Letter for each positive margin', async () => {
    for (const [margin, size, inset] of [['0in', '10.5in 8in', '0'], ['0.1in', 'landscape', '0.1in'], ['0.15in', 'landscape', '0.15in'], ['0.2in', 'landscape', '0.2in']]) {
      await page.selectOption('#oStripMarginSel', margin);
      await page.click('#pgUpdate');
      const css = await page.textContent('#pageStyle');
      assert.strictEqual(css.trim(), '@page { size: ' + size + '; margin: ' + inset + '; }');
    }
  });
  await test('hand-out strips: tick two classes, Update, and only those classes print', async () => {
    await page.selectOption('#oGroupSel', 'Sparks'); await page.waitForTimeout(150);
    const boxes = await page.$$eval('#oClassList input', b => b.map(x => x.value));
    assert(boxes.length >= 2, 'classes listed: ' + boxes.join(','));
    await page.check('#oClassList input[value="' + boxes[0] + '"]'); await page.check('#oClassList input[value="' + boxes[1] + '"]');
    await page.click('#pgUpdate'); await page.waitForTimeout(400);
    const rooms = await page.$$eval('#report .strip .stripname span', s => [...new Set(s.map(x => x.textContent))]);
    assert.deepStrictEqual(rooms.sort(), [boxes[0], boxes[1]].sort(), 'classes on strips: ' + rooms.join(','));
  });
  await test('Done still closes Options', async () => {
    await page.click('#pgDone'); await page.waitForTimeout(300);
    assert.strictEqual(await page.evaluate(() => document.getElementById('reportOptions').open), false);
  });
  await test('no script errors', async () => assert.deepStrictEqual(errs, []));
  console.log(passed + ' passed, ' + failed + ' failed'); await browser.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });

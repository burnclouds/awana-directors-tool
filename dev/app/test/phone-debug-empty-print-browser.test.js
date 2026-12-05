// Phone check (390 x 844): the Debug tab is usable and does not scroll sideways, and a report with nothing to print greys out
// Print / Save as PDF on a phone too (the same rule as the computer; see print-clean-browser F13). Invented test data only.
// Usage: NODE_PATH=<dir with playwright> node test/phone-debug-empty-print-browser.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), td = path.join(app, '..', 'test-data');
const DATA = path.join(td, fs.readdirSync(td).find(f => /TEST.*\.json$/.test(f)));
let passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
(async () => {
  const browser = await chromium.launch(), url = 'file://' + path.join(app, 'index.html');
  const open = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
    await page.goto(url); await page.setInputFiles('#splashFiles', [DATA]); await page.waitForFunction(() => /\d+ active/.test(document.getElementById('status').textContent)); return { page, ctx, errs }; };
  const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

  await test('Debug tab opens on a phone, its three pages are tappable, and the page does not scroll sideways', async () => {
    const { page, ctx, errs } = await open();
    await page.evaluate(() => App.showTab('debug')); await page.waitForTimeout(250);
    assert(await page.isVisible('#tab-debug'), 'Debug section visible');
    for (const sub of ['options', 'validate', 'debug']) {
      const b = page.locator('#tab-debug button[data-optsub="' + sub + '"]').first();
      assert(await b.isVisible(), sub + ' button visible');
      const box = await b.boundingBox(); assert(box && box.height >= 32, sub + ' button height ' + (box && box.height));
    }
    assert(await noSideScroll(page), 'no sideways scroll on Debug');
    assert.deepStrictEqual(errs, []);
    await ctx.close();
  });

  await test('an empty report greys out Print on a phone and the page does not scroll sideways', async () => {
    const { page, ctx, errs } = await open();
    await page.evaluate(() => document.querySelector('.tabs button[data-tab="reports"]').click()); await page.waitForTimeout(150);
    await page.evaluate(() => { App.reportOptions({}); App.showReport('pcChanges'); });
    await page.waitForTimeout(300);
    assert.strictEqual(await page.evaluate(() => document.getElementById('btnPrint').disabled), true, 'Print disabled for an empty report');
    assert(await page.isVisible('#btnPrint'), 'Print button still visible on a phone');
    assert(await noSideScroll(page), 'no sideways scroll on Reports');
    assert.deepStrictEqual(errs, []);
    await ctx.close();
  });
  await browser.close(); console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);
})();

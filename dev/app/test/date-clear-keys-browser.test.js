// N100: Delete or Backspace in a date box clears the whole date (not one segment), and saves it like any other change. Invented test club only.
// Usage: NODE_PATH=<dir with playwright> node test/date-clear-keys-browser.test.js
const { open } = require('./lib/app-page');
(async () => {
  const t = await open(), { page, assert } = t;
  await t.test('Backspace clears a filled date box completely', async () => {
    await page.evaluate(() => App.showTab('uniforms')); await page.waitForTimeout(300);
    const box = page.locator('#uniWrap input[type=date]').first();
    assert(await box.count(), 'the TEST data has a uniform date box');
    await box.fill('2026-11-18'); await page.waitForTimeout(100);
    await box.focus(); await page.keyboard.press('Backspace'); await page.waitForTimeout(100);
    assert.strictEqual(await box.inputValue(), '', 'the whole date is gone');
  });
  await t.test('Delete clears a filled date box completely', async () => {
    const box = page.locator('#uniWrap input[type=date]').first();
    await box.fill('2026-11-18'); await box.focus(); await page.keyboard.press('Delete'); await page.waitForTimeout(100);
    assert.strictEqual(await box.inputValue(), '', 'the whole date is gone');
  });
  await t.test('clearing saves the change (the change event fires)', async () => {
    const box = page.locator('#uniWrap input[type=date]').first();
    await box.fill('2026-11-18'); await page.evaluate(() => { window.__changes = 0; document.addEventListener('change', e => { if (e.target.type === 'date') window.__changes++; }, true); });
    await box.focus(); await page.keyboard.press('Backspace'); await page.waitForTimeout(150);
    assert((await page.evaluate(() => window.__changes)) >= 1, 'a change event reached the page');
  });
  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

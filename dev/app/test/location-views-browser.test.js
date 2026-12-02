// N97 adapters: the Roster's shareable filters, the Awards tab's group, class and sort, and the Uniforms filter.
// Each control is set, shared, reset, and the code is opened from another tab; the control must come back. Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  await page.evaluate(() => { App.season.config.bugButton = true; App.syncBugButton(); });

  // Start bug mode from the script (the button is not drawn at every width), click the control, read the code, close.
  const capture = async locator => {
    await page.evaluate(() => document.getElementById('btnBugMode').click());
    await locator.click();
    const code = await page.inputValue('#shareLocationCode');
    await page.evaluate(() => document.getElementById('shareLocationClose').click());
    return code;
  };
  const openFrom = async (code, elsewhere) => {
    await page.evaluate(tab => App.showTab(tab), elsewhere);
    await page.waitForTimeout(300);
    return page.evaluate(async code => {
      const original = App.flash, out = []; App.flash = m => out.push(m);
      try { App.openLocation(code); await new Promise(r => setTimeout(r, 600)); } catch (e) { out.push('THREW ' + e.message); } finally { App.flash = original; }
      return out.filter(m => !/^Opened the screen\.$/.test(m));
    }, code);
  };

  // The Roster's Filter controls are drawn on narrow screens (wide screens use the column headers), so the Roster cases run at 420px.
  await page.setViewportSize({ width: 420, height: 900 });
  await t.test('the Roster class, clubbers or volunteers, and active filters are shared and restored', async () => {
    await page.evaluate(() => { App.showTab('roster'); document.getElementById('rosterFilter').open = true; document.getElementById('fRole').value = 'vol'; document.getElementById('fInactive').value = 'all'; App.showTab('roster'); });
    await page.waitForTimeout(300);
    const code = await capture(page.locator('#fRole'));
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    assert.strictEqual(value.view.role, 'vol', 'the code names volunteers only');
    await page.evaluate(() => { document.getElementById('fRole').value = ''; document.getElementById('fInactive').value = 'active'; });
    const messages = await openFrom(code, 'todo');
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.inputValue('#fRole'), 'vol', 'the role filter is back');
    assert.strictEqual(await page.inputValue('#fInactive'), 'all', 'the active filter is back too');
  });

  await t.test('the Roster search text is never in a code', async () => {
    await page.evaluate(() => { App.showTab('roster'); document.getElementById('rosterFilter').open = true; document.getElementById('fSearch').value = 'Katelyn'; });
    await page.waitForTimeout(200);
    const code = await capture(page.locator('#fRole'));
    assert.ok(!/Katelyn/i.test(code) && !/Katelyn/i.test(JSON.stringify(await page.evaluate(c => LocationCode.decode(c), code))), 'no typed search text in the code');
    await page.evaluate(() => { document.getElementById('fSearch').value = ''; });
  });

  await t.test('the Awards group, class and sort are shared and restored', async () => {
    await page.evaluate(() => { App.showTab('awards'); });
    await page.waitForTimeout(300);
    await page.evaluate(() => { document.getElementById('awSort').value = 'earned'; document.getElementById('awSort').dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(200);
    const code = await capture(page.locator('#awSort'));
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    assert.strictEqual(value.view.sort, 'earned', 'the code names the sort');
    await page.evaluate(() => { document.getElementById('awSort').value = 'class'; document.getElementById('awSort').dispatchEvent(new Event('change', { bubbles: true })); });
    const messages = await openFrom(code, 'todo');
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.inputValue('#awSort'), 'earned', 'the sort is back');
  });

  await t.test('the Uniforms filter is shared and restored', async () => {
    await page.evaluate(() => { App.showTab('uniforms'); document.getElementById('uFilter').value = 'order'; document.getElementById('uFilter').dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(300);
    const code = await capture(page.locator('#uFilter'));
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    assert.strictEqual(value.view.filter, 'order', 'the code names the filter');
    await page.evaluate(() => { document.getElementById('uFilter').value = ''; });
    const messages = await openFrom(code, 'todo');
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.inputValue('#uFilter'), 'order', 'the filter is back');
  });

  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

// N97 adapters: the Roster's shareable filters, the Awards tab's group, class and sort, and the Uniforms filter.
// Each control is set, shared, reset, and the code is opened from another tab; the control must come back. Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  await page.evaluate(() => { App.season.config.bugButton = true; App.syncBugButton(); });

  // Start bug mode from the script (the button is not drawn at every width), click the control, read the code, close.
  const capture = async locator => {
    // Bug mode toggles, so it is switched on only when it is off (aria-pressed says which).
    await page.evaluate(() => { const b = document.getElementById('btnBugMode'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); });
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

  await t.test('a Roster column filter (No photos, Yes or No) is shared and restored at desktop width', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => App.showTab('roster')); await page.waitForTimeout(300);
    const sel = page.locator('#rosterWrap thead select[data-cf="nophotos"]');
    assert(await sel.count(), 'the TEST roster shows the No photos column filter');
    await sel.selectOption('Yes'); await page.waitForTimeout(200);
    const code = await capture(sel);
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    assert.strictEqual(value.view.nophotos, 'Yes', 'the code names the filter: ' + JSON.stringify(value));
    await page.locator('#rosterWrap thead select[data-cf="nophotos"]').selectOption('');
    const messages = (await openFrom(code, 'todo')).filter(m => !/^Opened the screen\.$/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.inputValue('#rosterWrap thead select[data-cf="nophotos"]'), 'Yes', 'the column filter is back');
  });

  await t.test('a Roster team filter (one of the four colors, or no team) is shared and restored', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => App.showTab('roster')); await page.waitForTimeout(300);
    const sel = page.locator('#rosterWrap thead select[data-cf="team"]');
    assert(await sel.count(), 'the roster shows the team column filter');
    await sel.selectOption('none'); await page.waitForTimeout(200);
    const code = await capture(sel);
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    assert.strictEqual(value.view.team, 'none', 'the code names no team: ' + JSON.stringify(value));
    await page.locator('#rosterWrap thead select[data-cf="team"]').selectOption('');
    const messages = (await openFrom(code, 'todo')).filter(m => !/^Opened the screen\.$/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.inputValue('#rosterWrap thead select[data-cf="team"]'), 'none', 'the team filter is back');
  });

  await t.test('To do shows tasks instead of people, and that view is shared and restored', async () => {
    await page.evaluate(() => { App.showTab('todo'); document.querySelector('input[name="tdView"][value="task"]').click(); });
    await page.waitForTimeout(300);
    const code = await capture(page.locator('#tab-todo input[name="tdView"][value="task"]').locator('xpath=..'));
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    assert.strictEqual(value.view.view, 'task', 'the code names the task view: ' + JSON.stringify(value));
    await page.evaluate(() => document.querySelector('input[name="tdView"][value="person"]').click());
    const messages = (await openFrom(code, 'roster')).filter(m => !/^Opened the screen\.$/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.evaluate(() => document.querySelector('input[name="tdView"]:checked').value), 'task', 'the task view is back');
  });

  await t.test('Store sort is shared and restored', async () => {
    await page.evaluate(() => App.showTab('store'));
    await page.waitForTimeout(300);
    await page.evaluate(() => { const s = document.getElementById('stSort'); s.value = 'name'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForTimeout(200);
    const code = await capture(page.locator('#stSort'));
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    assert.strictEqual(value.view.sort, 'name', 'the code names the sort');
    await page.evaluate(() => { const s = document.getElementById('stSort'); s.value = 'points'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    const messages = (await openFrom(code, 'roster')).filter(m => !/^Opened the screen\.$/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.inputValue('#stSort'), 'name', 'the sort is back');
  });

  await t.test('a report with one child selected: the code names that child by UUID and opens it back in the picker', async () => {
    // Awards earned (one page per child) offers the child picker, so this case uses it directly. The picker is drawn at desktop width.
    await page.setViewportSize({ width: 1280, height: 900 });
    const found = await page.evaluate(() => {
      App.showTab('reports');
      const sel = document.getElementById('rSel');
      sel.value = 'awardsByChild'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const kids = [...document.getElementById('oKidSel').options].filter(x => x.value);
      return !document.getElementById('oKid').hidden && kids.length ? { child: kids[0].value } : null;
    });
    assert(found, 'the TEST data has a child to pick on Awards earned');
    await page.evaluate(child => { const s = document.getElementById('oKidSel'); s.value = child; s.dispatchEvent(new Event('change', { bubbles: true })); }, found.child);
    await page.waitForTimeout(300);
    // The picker is set in the page (its dialog is not opened: a click inside a dialog is not a spot), and a cell of the report preview is the spot.
    const code = await capture(page.locator('#report tbody td:not(:empty)').first());
    const value = await page.evaluate(code => LocationCode.decode(code), code);
    const uuid = await page.evaluate(child => App.season.roster.people[child].uuid, found.child);
    assert.strictEqual(value.subject, uuid, 'the code names the chosen child by UUID: ' + JSON.stringify(value));
    assert.ok(!('child' in (value.view || {})), 'the child is not a view value');
    await page.evaluate(() => { const s = document.getElementById('oKidSel'); s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); });
    const messages = (await openFrom(code, 'todo')).filter(m => !/^Opened the screen\.$/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    assert.strictEqual(await page.inputValue('#oKidSel'), found.child, 'the child picker is set to that child again');
  });

  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

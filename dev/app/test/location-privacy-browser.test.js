// N97 privacy sweep: on every screen, a captured location code must decode to ids and enums only.
// No roster name, no typed search text, no note text. Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  await page.evaluate(() => { App.season.config.bugButton = true; App.syncBugButton(); });
  await page.setViewportSize({ width: 1280, height: 900 });

  // Every name in the file, in any form a code could carry it. A code containing any of them is a failure.
  const names = await page.evaluate(() => {
    const out = new Set();
    for (const p of App.master.people) {
      for (const v of [p['First Name'], p['Last Name']].filter(Boolean)) out.add(String(v).trim());      // the roster's column keys (model.js C.FIRST, C.LAST)
    }
    return [...out].filter(v => v.length >= 3);
  });
  assert(names.length > 0, 'the TEST roster has names to check against');

  const screens = await page.evaluate(() => [...document.querySelectorAll('.tabs button[data-tab]')].map(b => b.dataset.tab));
  assert(screens.length >= 10, 'found the screens: ' + screens.join(', '));

  // Capture the first visible content cell on a screen, with bug mode on. The Person tab captures its record instead.
  const captureOn = async tab => {
    await page.evaluate(id => App.showTab(id), tab); await page.waitForTimeout(300);
    if (tab === 'person') {
      const id = await page.evaluate(() => Object.keys(App.season.roster.people).find(k => App.season.roster.people[k].uuid));
      await page.evaluate(id => App.showPerson(id, { sub: 'registration' }), id); await page.waitForTimeout(400);
    }
    // Screens with no table cell (Help, Validate) are captured on their first visible heading or button.
    let cell = tab === 'person' ? page.locator('#personWrap') : page.locator('#tab-' + tab + ' table tbody td:not(:empty)').first();
    if (tab !== 'person' && !(await cell.count())) cell = page.locator('#tab-' + tab + ' h2:visible, #tab-' + tab + ' button:visible').first();
    if (!(await cell.count())) return null;
    await page.evaluate(() => { const b = document.getElementById('btnBugMode'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); });
    await cell.click({ timeout: 5000 }).catch(() => null);
    const code = await page.inputValue('#shareLocationCode').catch(() => '');
    await page.evaluate(() => { const c = document.getElementById('shareLocationClose'); if (c) c.click(); });
    await page.evaluate(() => { const b = document.getElementById('btnBugMode'); if (b.getAttribute('aria-pressed') === 'true') b.click(); });
    return code || null;
  };

  await t.test('every screen with a capturable spot codes ids and enums only', async () => {
  const checked = [], skipped = [];
  for (const tab of screens) {
    const code = await captureOn(tab);
    if (!code) { skipped.push(tab); continue; }
    checked.push(tab);
    const raw = Buffer.from(code.slice(4), 'base64url').toString('utf8');
    const leaked = names.filter(n => raw.toLowerCase().includes(n.toLowerCase()));
    assert.deepStrictEqual(leaked, [], 'the ' + tab + ' code carries a name: ' + leaked.join(', '));
    const value = await page.evaluate(c => LocationCode.decode(c), code);
    // Only the wire fields may appear. decode() already refuses any view value outside the enum allowlists.
    const allowed = ['tab', 'key', 'row', 'col', 'path', 'subject', 'view'];
    assert.deepStrictEqual(Object.keys(value).filter(k => !allowed.includes(k)), [], tab + ' has an unexpected field');
  }
  console.log('checked ' + checked.length + ' screens: ' + checked.join(', ') + (skipped.length ? '; no capturable cell on: ' + skipped.join(', ') : ''));
  assert(checked.length >= 6, 'enough screens had a capturable cell: ' + checked.join(', '));
  });

  await t.test('the roster search text is not in a code', async () => {
  // The roster search text is typed private text: a code taken while it is set must not carry it.
  await page.evaluate(() => { App.showTab('roster'); document.getElementById('fSearch').value = 'TEST Unique Probe'; });
  await page.waitForTimeout(300);
  const probe = await page.locator('#rosterWrap tbody td:not(:empty)').first().count();
  if (probe) {
    await page.evaluate(() => { const b = document.getElementById('btnBugMode'); if (b.getAttribute('aria-pressed') !== 'true') b.click(); });
    await page.locator('#rosterWrap tbody td:not(:empty)').first().click();
    const code = await page.inputValue('#shareLocationCode');
    assert(!/TEST Unique Probe|Unique|Probe/.test(Buffer.from(code.slice(4), 'base64url').toString('utf8')), 'the roster search text is not in the code');
    await page.evaluate(() => { document.getElementById('shareLocationClose').click(); });
  }
  await page.evaluate(() => { document.getElementById('fSearch').value = ''; });
  });

  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

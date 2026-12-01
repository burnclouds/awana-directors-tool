// N97: a location code carries the spot's trail (as a flag does), with every name and contact detail removed. Opening the code finds the same spot.
// Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const child = await page.evaluate(() => { const p = App.master.people.find(x => Model.isClubber(x) && Model.isActive(x)); return { name: Model.fullName(p), first: p[Model.C.FIRST], last: p[Model.C.LAST] }; });

  await t.test('a trail loses names, e-mail addresses and long digit runs, and keeps the labels', async () => {
    const out = await page.evaluate(child => App.flagScrubTrail([
      'Roster', child.name, 'Reading the note', 'Call ' + child.last + ' about it', 'mail x@test.invalid', 'Registration 7000001', 'Save', 'Tonight'
    ]), child);
    assert.deepStrictEqual(out, ['Roster', 'Reading the note', 'Save', 'Tonight'], JSON.stringify(out));
  });

  await t.test('a code made from a spot on the Options page opens that spot again, after leaving the page', async () => {
    await page.evaluate(() => App.showTab('options'));
    await page.waitForTimeout(200);
    const spot = await page.evaluate(() => { const b = [...document.querySelectorAll('#tab-options button')].find(x => x.offsetParent && (x.textContent || '').trim().length > 0); if (b) b.dataset.n97 = '1'; return !!b; });
    assert.ok(spot, 'a visible button on Options');
    // the real sharing path: Bug mode, click the spot, and read the code from the dialog (the Bug button needs its Options switch on)
    await page.evaluate(() => { App.season.config.bugButton = true; App.syncBugButton(); });
    await page.click('#btnBugMode');
    await page.click('[data-n97="1"]');
    await page.waitForSelector('#shareLocationCode');
    const code = await page.inputValue('#shareLocationCode');
    const sharedText = await page.evaluate(() => (document.querySelector('[data-n97="1"]').textContent || '').trim());
    await page.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); const b = document.getElementById('btnBugMode'); if (b && b.getAttribute('aria-pressed') === 'true') b.click(); });
    await page.evaluate(() => App.showTab('roster'));
    await page.waitForTimeout(200);
    await page.evaluate(code => App.openLocation(code), code);
    await page.waitForTimeout(200);
    // the Options page redraws when it opens, so the marker is gone: the highlighted spot must be the same kind of button with the same text
    const flashedText = await page.evaluate(() => { const el = document.querySelector('.flashflag'); return el ? (el.textContent || '').trim() : null; });
    assert.equal(flashedText, sharedText, 'the highlighted spot is the one that was shared: ' + flashedText);
  });

  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

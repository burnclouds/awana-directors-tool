// N97: a person who appears in more than one row of a table is told apart by occurrence (row.i), and a Person-tab code names its person (subject).
// Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  await page.evaluate(() => { App.season.config.bugButton = true; App.syncBugButton(); });

  // Capture a spot in bug mode, read the code, and close the dialog.
  const capture = async locator => {
    await page.click('#btnBugMode');
    await locator.click();
    const code = await page.inputValue('#shareLocationCode');
    await page.click('#shareLocationClose');
    return code;
  };
  // Open a code from another screen and report which element is highlighted and any messages.
  const openFrom = async (code, elsewhere) => {
    await page.evaluate(tab => App.showTab(tab), elsewhere);
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelectorAll('.flashflag').forEach(el => el.classList.remove('flashflag')));
    const messages = await page.evaluate(async code => {
      const original = App.flash, out = []; App.flash = m => out.push(m);
      try { App.openLocation(code); await new Promise(r => setTimeout(r, 600)); } catch (e) { out.push('THREW ' + e.message); } finally { App.flash = original; }
      return out;
    }, code);
    return messages;
  };

  await t.test('a person in two To do rows: the code opens the second occurrence, not the first', async () => {
    await page.evaluate(() => App.showTab('todo')); await page.waitForTimeout(300);
    const pair = await page.evaluate(() => {
      const who = r => r.dataset.id || r.dataset.kid;
      const rows = [...document.querySelectorAll('#tab-todo table tbody tr')].filter(who);
      const count = {}; rows.forEach(r => { count[who(r)] = (count[who(r)] || 0) + 1; });
      const id = Object.keys(count).find(k => count[k] > 1);
      return id ? { id, n: count[id] } : null;
    });
    assert(pair, 'the TEST data has a person in two To do rows');
    await page.evaluate(() => App.showTab('todo')); await page.waitForTimeout(300);
    const target = page.locator('#tab-todo table tbody tr[data-id="' + pair.id + '"], #tab-todo table tbody tr[data-kid="' + pair.id + '"]').nth(1).locator('td').first();
    const code = await capture(target);
    const value = await page.evaluate(code => LocationCode.decode(code), code);
    assert.strictEqual(value.row.i, 1, 'the code says this is the second occurrence: ' + JSON.stringify(value.row));
    const messages = (await openFrom(code, 'roster')).filter(m => !/^Opened/.test(m));
    assert.deepStrictEqual(messages, [], 'no unavailable message: ' + messages.join(' | '));
    const hit = await page.evaluate(() => { const who = r => r.dataset.id || r.dataset.kid; const el = document.querySelector('.flashflag'); if (!el) return null; const tr = el.closest('tr'); const rows = [...document.querySelectorAll('#tab-todo table tbody tr')].filter(r => who(r) && who(r) === who(tr)); return { id: who(tr), index: rows.indexOf(tr) }; });
    assert(hit && hit.id === pair.id, 'the highlighted row is that person: ' + JSON.stringify(hit));
    assert.strictEqual(hit.index, 1, 'and it is the second occurrence: ' + JSON.stringify(hit));
  });

  await t.test('a Person-tab code opens its own person even after another person is selected', async () => {
    const [a, b] = await page.evaluate(() => {
      return Object.keys(App.season.roster.people).filter(id => App.season.roster.people[id].uuid).slice(0, 2);
    });
    assert(a && b && a !== b, 'two people to choose from');
    // Registration draws into #personWrap (Progress draws into #progressWrap).
    await page.evaluate(id => { App.showTab('person'); App.showPerson(id, { sub: 'registration' }); }, a); await page.waitForTimeout(500);
    const code = await capture(page.locator('#personWrap'));
    const value = await page.evaluate(code => LocationCode.decode(code), code);
    const uuidA = await page.evaluate(id => App.season.roster.people[id].uuid, a);
    assert.strictEqual(value.subject, uuidA, 'the code names person A');
    await page.evaluate(id => App.showPerson(id, { sub: 'registration' }), b); await page.waitForTimeout(500);
    const messages = (await openFrom(code, 'roster')).filter(m => !/^Opened/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens: ' + messages.join(' | '));
    const selected = await page.evaluate(() => App.places.person.get().state.id);
    assert.strictEqual(selected, a, 'the Person tab is on person A, not on the person selected before');
    const lit = await page.evaluate(() => { const el = document.querySelector('.flashflag'); return el ? el.tagName + '#' + el.id + '.' + el.className + ' inPerson=' + !!el.closest('#personWrap') : 'none'; });
    assert(/inPerson=true/.test(lit), 'and the highlight is in the person record: ' + lit);
  });

  await t.test('a Person-tab code for a person this file does not have is unavailable, not a guess', async () => {
    const code = await page.evaluate(() => LocationCode.encode({ tab: 'person', subject: '00000000-0000-4000-8000-000000000000' }));
    const messages = await openFrom(code, 'roster');
    assert(messages.some(m => /unavailable/.test(m)) && messages.length > 0, 'a clear message: ' + messages.join(' | '));
  });

  await t.test('a spot inside the collapsed Person Filter opens the Filter and highlights the label', async () => {
    await page.evaluate(id => { App.showTab('person'); App.showPerson(id, { sub: 'registration' }); }, await page.evaluate(() => Object.keys(App.season.roster.people)[0])); await page.waitForTimeout(400);
    await page.evaluate(() => { document.getElementById('peFilter').open = true; }); await page.waitForTimeout(200);
    const code = await capture(page.locator('#peFilter .pefilterbody label').first());
    await page.evaluate(() => { document.getElementById('peFilter').open = false; });
    const messages = (await openFrom(code, 'roster')).filter(m => !/^Opened the screen\.$/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens without an unavailable message: ' + messages.join(' | '));
    const lit = await page.evaluate(() => { const el = document.querySelector('.flashflag'); return el ? 'label in filter=' + !!el.closest('#peFilter') + ' filterOpen=' + document.getElementById('peFilter').open : 'none'; });
    assert.strictEqual(lit, 'label in filter=true filterOpen=true', 'the label is highlighted and its Filter is open: ' + lit);
  });

  await t.test('on a narrow screen the Filter is a real disclosure: a spot in it opens the Filter', async () => {
    await page.setViewportSize({ width: 420, height: 900 });
    await page.evaluate(() => { App.showTab('person'); }); await page.waitForTimeout(300);
    await page.evaluate(() => { document.getElementById('peFilter').open = true; }); await page.waitForTimeout(200);
    // The bug button is not drawn at this width, so bug mode starts from the script; the label itself is clicked.
    await page.evaluate(() => document.getElementById('btnBugMode').click());
    await page.locator('#peFilter .pefilterbody label').first().click();
    const code = await page.inputValue('#shareLocationCode');
    await page.evaluate(() => document.getElementById('shareLocationClose').click());
    await page.evaluate(() => { document.getElementById('peFilter').open = false; });
    const messages = (await openFrom(code, 'roster')).filter(m => !/^Opened the screen\.$/.test(m));
    assert.deepStrictEqual(messages, [], 'it opens without an unavailable message: ' + messages.join(' | '));
    const lit = await page.evaluate(() => { const el = document.querySelector('.flashflag'); return el ? 'label in filter=' + !!el.closest('#peFilter') + ' filterOpen=' + document.getElementById('peFilter').open : 'none'; });
    assert.strictEqual(lit, 'label in filter=true filterOpen=true', 'the label is highlighted and the Filter is open: ' + lit);
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await t.done();
})().catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

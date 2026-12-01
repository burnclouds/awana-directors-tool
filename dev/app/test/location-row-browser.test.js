// N93 highlight: a location code can name the exact row (the child's registration number, and the row's position). Opening it highlights that row.
// A code naming a child not in the file highlights nothing and says so. A code with a name in its row ID is refused.
// Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const child = await page.evaluate(() => { const p = App.master.people.find(x => Model.isClubber(x)); return { uuid: App.season.roster.people[p[Model.X.ID]].uuid, id: p[Model.X.ID] }; });
  const flashed = () => page.evaluate(() => [...document.querySelectorAll('tr.flashflag')].map(r => r.dataset.id || ''));

  await t.test('a code for a child in the file highlights that child’s row', async () => {
    const code = await page.evaluate(uuid => LocationCode.encode({ tab: 'roster', row: { id: uuid, n: 0 } }), child.uuid);
    await page.evaluate(code => App.openLocation(code), code);
    await page.waitForTimeout(150);
    const f = await flashed();
    assert.ok(f.some(id => id.includes(child.id)), 'the child’s row is highlighted: ' + f.length);
  });
  await t.test('a code for a child not in the file highlights nothing, and says so', async () => {
    const code = await page.evaluate(() => LocationCode.encode({ tab: 'roster', row: { id: '00000000-0000-4000-8000-000000000000', n: 0 } }));
    const msgs = await page.evaluate(code => { const out = []; const orig = App.flash; App.flash = (m, k) => { out.push(String(m)); return orig.call(App, m, k); }; try { App.openLocation(code); } finally { App.flash = orig; } return out; }, code);
    await page.waitForTimeout(150);
    assert.equal((await flashed()).length, 0, 'no other row is highlighted');
    assert.ok(msgs.some(m => /highlighted row/.test(m)), 'the screen says the row is not available: ' + msgs.join(' | '));
  });
  await t.test('a code with a name in its row ID is refused', async () => {
    const code = 'AW1.' + await page.evaluate(() => btoa(JSON.stringify({ tab: 'roster', row: { id: 'Joyce', n: 0 } })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
    const refused = await page.evaluate(code => { try { LocationCode.decode(code); return false; } catch (e) { return true; } }, code);
    assert.equal(refused, true, 'a row ID with letters is not accepted');
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

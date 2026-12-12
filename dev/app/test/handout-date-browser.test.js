// Hand out: a date typed on a row gives the award on that date; Same date gives the next row the last date entered (as on the progress sheets).
// Invented test club only. Usage: NODE_PATH=<dir with playwright> node test/handout-date-browser.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), td = path.join(app, '..', 'test-data'), DATA = path.join(td, fs.readdirSync(td).find(f => /TEST.*\.json$/.test(f)));
let passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
setTimeout(() => { console.log('timed out'); process.exit(2); }, 170000).unref();
(async () => {
  const browser = await chromium.launch(), url = 'file://' + path.join(app, 'index.html');
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept());
  await page.goto(url); await page.evaluate(() => { App.today = () => '2026-12-09'; }); await page.setInputFiles('#splashFiles', [DATA]); await page.waitForFunction(() => /\d+ active/.test(document.getElementById('status').textContent));
  await page.evaluate(() => { const s = App.season, M = Model; const kids = App.master.people.filter(p => M.isActive(p) && M.isClubber(p) && M.groupOf(M.room(p)) === 'Sparks').slice(0, 2);
    kids.forEach((p, i) => Season.addAward(s, '2026-10-21', p[M.X.ID], 'Test Award ' + (i + 1))); App.touch(); window.__ids = kids.map(p => p[M.X.ID]); });
  await page.evaluate(() => { App.showTab('awards'); App.showReport && 0; }); await page.evaluate(() => { document.querySelector('[data-awsub="hand"]').click(); }); await page.waitForTimeout(300);

  await test('a date typed on a hand-out row gives the award on that date', async () => {
    const box = page.locator('input[data-hogdate]').first(); const id = await box.getAttribute('data-hogdate');
    await box.fill('2026-12-02'); await box.dispatchEvent('change'); await page.waitForTimeout(300);
    const got = await page.evaluate(id => { const s = App.season; return Season.givenShown(s, id, 'Test Award 1'); }, id);
    assert.strictEqual(got, '2026-12-02', 'given date: ' + got);
  });
  await test('Same date on the next row gives it the last date entered', async () => {
    const btn = page.locator('button[data-hogsame]').first(); assert.strictEqual(await btn.count(), 1, 'Same date button shows');
    const id = await btn.getAttribute('data-hogsame'), award = await btn.getAttribute('data-hoaward');
    await btn.click(); await page.waitForTimeout(300);
    const got = await page.evaluate(([id, award]) => Season.givenShown(App.season, id, award), [id, award]);
    assert.strictEqual(got, '2026-12-02', 'given date: ' + got);
  });
  await test('announce names link to the progress sheet, as hand-out names do', async () => {
    await page.evaluate(() => document.querySelector('[data-awsub="announce"]').click()); await page.waitForTimeout(300);
    const links = await page.locator('#awSecAnnounce a[data-awprog]').count();
    assert(links > 0, 'no name links on the Announce table');
    const plain = await page.locator('#awSecAnnounce td:first-child').evaluateAll(tds => tds.filter(td => !td.querySelector('a')).length);
    assert.strictEqual(plain, 0, plain + ' announce names are plain text');
  });
  await test('Print award strips sits in the top bar beside Slide images, shown on Hand out only', async () => {
    await page.evaluate(() => document.querySelector('[data-awsub="hand"]').click()); await page.waitForTimeout(300);
    const inBar = await page.evaluate(() => { const b = document.getElementById('btnAwStrips'); return !!b && b.closest('#awardsBar') !== null && !b.hidden; });
    assert(inBar, 'the strips button is not in the top bar on Hand out');
    assert.strictEqual(await page.locator('#awSecHand button#btnAwStrips').count(), 0, 'the strips button is still at the foot of Hand out');
    await page.evaluate(() => document.querySelector('[data-awsub="announce"]').click()); await page.waitForTimeout(200);
    assert.strictEqual(await page.evaluate(() => document.getElementById('btnAwStrips').hidden), true, 'the strips button shows on Announce');
  });
  await test('the Awards top bar has one info icon, and the action button sits in the same spot on every sub-tab', async () => {
    assert.strictEqual(await page.locator('#awardsBar i.info').count(), 1, 'more than one info icon in the Awards bar');
    const spots = {};
    for (const sub of ['announce', 'hand', 'ceremony']) {
      await page.evaluate(sub => document.querySelector('[data-awsub="' + sub + '"]').click(), sub); await page.waitForTimeout(200);
      spots[sub] = await page.evaluate(() => { const b = [...document.querySelectorAll('#awardsBar button')].filter(x => !x.hidden && x.offsetParent).pop(); const r = b.getBoundingClientRect(); return Math.round(r.right); });
    }
    const v = Object.values(spots);
    assert(v.every(x => Math.abs(x - v[0]) <= 2), 'action button moves between sub-tabs: ' + JSON.stringify(spots));
  });
  await test('Awards bar opens the correct help note on each sub-tab', async () => {
    const statesTitle = 'Earned, announced, given';
    const icon = page.locator('#awardsBar i.info');
    const title = page.locator('.infobox:visible .infotitle');
    for (const [sub, expected] of [
      ['announce', 'Slide images'],
      ['hand', statesTitle],
      ['ceremony', statesTitle],
      ['announce', 'Slide images'],
    ]) {
      await page.click('[data-awsub="' + sub + '"]');
      await icon.click();
      assert.strictEqual(await title.textContent(), expected, sub);
      await page.click('.infobox:visible .infoclose');
    }
  });
  await test('End of year hides Given dates until EoY reconcile is pressed', async () => {
    await page.evaluate(() => { const s = App.season, M = Model; const k = App.master.people.find(p => M.isActive(p) && M.isClubber(p) && M.groupOf(M.room(p)) === 'Sparks'); Season.addAward(s, '2026-09-23', k[M.X.ID], '2nd Book Award Medallion'); App.touch(); App.showTab('awards'); });
    await page.evaluate(() => document.querySelector('[data-awsub="ceremony"]').click()); await page.waitForTimeout(300);
    const boxesBefore = await page.locator('#awSecCeremony input[type=date], #awSecCeremony button[data-hogtoday]').count();
    assert.strictEqual(boxesBefore, 0, 'given controls shown before reconcile: ' + boxesBefore);
    await page.click('#awSecCeremony button[data-eoyrecon]'); await page.waitForTimeout(300);
    const boxesAfter = await page.locator('#awSecCeremony input[type=date], #awSecCeremony button[data-hogtoday]').count();
    assert(boxesAfter > 0, 'given controls still hidden after reconcile');
    const tops = await page.evaluate(() => { const td = document.querySelector('#awSecCeremony td:has(> .uov)'); const btn = td.querySelector('button[data-hogtoday]').getBoundingClientRect(), no = td.querySelector('.uov').getBoundingClientRect(); return { btn: Math.round(btn.top + btn.height / 2), no: Math.round(no.top + no.height / 2) }; });
    if (await page.evaluate(() => window.innerWidth) >= 900) assert(Math.abs(tops.btn - tops.no) <= 6, 'no date is not on the same line as Given today: ' + JSON.stringify(tops));
    await page.click('#awSecCeremony button[data-eoyrecon]'); await page.waitForTimeout(300);
  });
  await test('no date sits on the Given line on Hand out too, when wide', async () => {
    await page.evaluate(() => { const s = App.season, M = Model; const k = App.master.people.filter(p => M.isActive(p) && M.isClubber(p)).slice(4, 5); k.forEach(p => Season.addAward(s, '2026-10-21', p[M.X.ID], 'Test Award 9')); App.touch(); App.showTab('awards'); });
    await page.evaluate(() => document.querySelector('[data-awsub="hand"]').click()); await page.waitForTimeout(300);
    if (await page.evaluate(() => innerWidth) < 900) return;
    const tops = await page.evaluate(() => { const td = document.querySelector('#awSecHand td:has(> .uov)'); if (!td) return null; const b = td.querySelector('button[data-hogtoday]').getBoundingClientRect(), n = td.querySelector('.uov').getBoundingClientRect(); return { btn: Math.round(b.top + b.height / 2), no: Math.round(n.top + n.height / 2) }; });
    assert(tops, 'no Given cell on Hand out');
    assert(Math.abs(tops.btn - tops.no) <= 6, 'Hand out: no date not on the Given line ' + JSON.stringify(tops));
  });
  await test('Announced today marks an announce row today, when today is not a club night', async () => {
    await page.evaluate(() => { App.today = () => '2026-12-10'; });
    await page.evaluate(() => { const s = App.season, M = Model; App.master.people.filter(p => M.isActive(p) && M.isClubber(p)).slice(6, 7).forEach(p => Season.addAward(s, '2026-10-21', p[M.X.ID], 'Test Award 10')); App.touch(); App.showTab('awards'); });
    await page.evaluate(() => document.querySelector('[data-awsub="announce"]').click()); await page.waitForTimeout(300);
    const btn = page.locator('#awSecAnnounce button[data-anntoday]').first();
    assert(await btn.count() > 0, 'no Announced today button on Announce');
    const before = await page.locator('#awSecAnnounce button[data-anntoday]').count();
    const aid = await btn.getAttribute('data-aid'), award = await btn.getAttribute('data-anntoday');
    await btn.click(); await page.waitForTimeout(300);
    const got = await page.evaluate(([aid, award]) => (App.season.awards['2026-12-10'] || {})[aid] || [], [aid, award]);
    assert(got.includes(award), 'not recorded as announced on today: ' + JSON.stringify(got));
    assert.strictEqual(await page.locator('#awSecAnnounce button[data-anntoday]').count(), before - 1, 'the row did not leave the Announce list');
  });
  await test('no script errors', async () => assert.deepStrictEqual(errs, []));
  console.log(passed + ' passed, ' + failed + ' failed'); await browser.close(); process.exit(failed ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });

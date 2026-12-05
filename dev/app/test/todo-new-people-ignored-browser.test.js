// To do: "only the people this import added" and the ignored count. With the box ticked, the "show the N ignored" count and the
// ignored rows counted must only be the people this import added; unticked, every ignored item counts. Bring all back clears both.
// Invented test club only. Usage: NODE_PATH=<dir with playwright> node test/todo-new-people-ignored-browser.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), td = path.join(app, '..', 'test-data');
const DATA = path.join(td, fs.readdirSync(td).find(f => /TEST.*\.json$/.test(f)));
let passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
(async () => {
  const browser = await chromium.launch(), url = 'file://' + path.join(app, 'index.html');
  const open = async () => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.dismiss());
    await page.goto(url); await page.setInputFiles('#splashFiles', [DATA]); await page.waitForFunction(() => /\d+ active/.test(document.getElementById('status').textContent)); return { page, ctx, errs }; };

  await test('ignored count and rows follow the new-people box; Bring all back clears them', async () => {
    const { page, ctx, errs } = await open();
    // Two people with open items: one stands in for "added by this import", one is an existing person.
    const setup = await page.evaluate(() => {
      const withItems = App.master.people.filter(p => Model.isActive(p) && App.todoFor(p[Model.X.ID]).length >= 1).slice(0, 2);
      if (withItems.length < 2) return null;
      const [fresh, old] = withItems.map(p => p[Model.X.ID]);
      App.lastImport = Object.assign({}, App.lastImport || {}, { name: 'test import', findings: [], counts: {}, kept: null, newIds: new Set([fresh]) });
      const key = id => { const i = App.todoFor(id)[0]; return i.group + '|' + id + '|' + i.text; };
      App.season.config.todoIgnored = [key(fresh), key(old)];
      App.refresh(); App.showTab('todo');
      return { fresh, old };
    });
    assert(setup, 'need two people with open To do items in the test data');
    await page.waitForTimeout(250);
    const label = async () => page.evaluate(() => { const l = document.querySelector('#tdShowIgn'); return l ? l.parentElement.textContent.trim() : ''; });
    // Box ticked (default): only the newly added person's ignored item counts.
    assert.strictEqual(await page.isChecked('#tdOnlyNew'), true, 'the new-people box is ticked by default');
    assert(/show the 1 ignored/.test(await label()), 'count with box ticked: ' + await label());
    // Box unticked: both ignored items count.
    await page.uncheck('#tdOnlyNew'); await page.waitForTimeout(200);
    assert(/show the 2 ignored/.test(await label()), 'count with box unticked: ' + await label());
    // Tick "show the ignored" and check the rows match the count.
    await page.check('#tdShowIgn'); await page.waitForTimeout(150);
    assert.strictEqual(await page.locator('#todoWrap tr.off').count(), 2, 'two ignored rows shown with the box unticked');
    await page.check('#tdOnlyNew'); await page.waitForTimeout(200);
    assert.strictEqual(await page.locator('#todoWrap tr.off').count(), 1, 'one ignored row shown with the box ticked');
    assert(/show the 1 ignored/.test(await label()), 'label still 1 after re-ticking: ' + await label());
    // Bring all back clears both stored ignores.
    await page.click('#tdBack'); await page.waitForTimeout(250);
    assert.deepStrictEqual(await page.evaluate(() => App.season.config.todoIgnored), [], 'Bring all back clears the stored list');
    assert.deepStrictEqual(errs, []);
    await ctx.close();
  });
  await browser.close(); console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);
})();

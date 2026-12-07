// The Save button shows the state of the data file: blue when everything is saved, yellow/orange with unsaved edits, and its tooltip gives the count.
// The unsaved list opens from the File menu ("Review unsaved edits"), not from a pill. Invented test club only.
// Usage: NODE_PATH=<dir with playwright> node test/save-button-state-browser.test.js
const assert = require('assert'), fs = require('fs'), http = require('http'), path = require('path');
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), td = path.join(app, '..', 'test-data'), DATA = path.join(td, fs.readdirSync(td).find(f => /TEST.*\.json$/.test(f)));
let passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]).replace(/^\//, '') || 'index.html', f = path.join(app, u);
  if (!f.startsWith(app) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); res.end(fs.readFileSync(f));
});
(async () => {
  await new Promise(r => server.listen(0, r));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(); page.on('dialog', d => d.accept());
  await page.goto('http://localhost:' + server.address().port + '/index.html'); await page.setInputFiles('#splashFiles', [DATA]); await page.waitForTimeout(700);
  const btn = () => page.$eval('#btnSeasonSave', b => ({ unsaved: b.classList.contains('unsaved'), bg: getComputedStyle(b).backgroundColor, title: b.title }));
  const edit = () => page.evaluate(() => { const id = Object.keys(App.season.roster.people)[0]; Season.setMark(App.season, '2026-10-28', id, 'h', 1); App.commitScope(() => App.changed()); });

  await test('a freshly opened data file shows the Save button as saved (blue, no unsaved marking)', async () => {
    const b = await btn(); assert.strictEqual(b.unsaved, false, JSON.stringify(b)); assert.notStrictEqual(b.bg, 'rgb(245, 183, 0)', 'not orange when saved: ' + b.bg);
  });
  await test('one edit makes the Save button yellow/orange, and its tooltip gives the count', async () => {
    await edit(); await page.waitForTimeout(150);
    const b = await btn(); assert(b.unsaved, JSON.stringify(b)); assert.strictEqual(b.bg, 'rgb(245, 183, 0)', 'orange: ' + b.bg); assert(/^1 unsaved edit/.test(b.title), 'tooltip: ' + b.title);
  });
  await test('the unsaved list opens from the File menu, not from a pill', async () => {
    await page.click('#btnFile'); await page.click('#fileMenu [data-fm="review"]');
    assert(await page.locator('#unsavedDialog').isVisible(), 'the review dialog opens');
    await page.keyboard.press('Escape');
  });
  await test('the status words stay in the page for screen readers (not shown)', async () => {
    const r = await page.$eval('#seasonStatus', e => ({ text: e.textContent.trim(), w: e.getBoundingClientRect().width, role: e.getAttribute('role') }));
    assert(/1 unsaved edit/.test(r.text), JSON.stringify(r)); assert(r.w <= 1, 'the status line is visually hidden: ' + r.w); assert.strictEqual(r.role, 'status');
  });

  await browser.close(); server.close();
  console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

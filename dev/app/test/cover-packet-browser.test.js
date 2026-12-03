// N87 substitute packet integration and Chromium PDF coverage. Invented TEST roster only.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');
const { onAppDialog } = require('./lib/app-dialogs');
const Model = require('../model.js'), Season = require('../season.js');

const app = path.join(__dirname, '..'), url = 'http://127.0.0.1:8765/index.html';
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const night = '2026-11-11', otherNight = '2026-11-18', full = 'Sparks A', mixed = 'Sparks B', puggles = 'Puggles';
const packet = '#rSel', list = '#myClassPages li', sheet = '#report .sheet:not(.emptysheet,.skip)';
const roomOrder = [puggles, full, mixed];

function testFile({ many = 21 } = {}) {
  const s = Season.blank('2026-27');
  const { C, X } = Model;
  function add(id, room, progress) {
    s.roster.people[id] = { pc: { [C.FIRST]: id, [C.LAST]: 'Sample', [C.ROOM]: room }, v: { [X.ACTIVE]: '1' } };
    if (progress) s.progress[id] = { HG: { 'RJ1.1': night } };
  }
  for (let i = 1; i <= many; i++) add('TEST Sparks ' + String(i).padStart(2, '0'), full, true);
  add('TEST Puggle', puggles, false);
  add('TEST Blank', mixed, false);
  add('TEST Filled', mixed, true);
  s.config.clubDay = 3;
  s.calendar = Array.from({ length: 15 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 10, 4 + i * 7));
    return { Date: date.toISOString().slice(0, 10), Quarter: 'Q2', Theme: 'TEST Theme ' + (i + 1) };
  });
  return Season.toJson(s);
}
const tab = (page, name) => page.evaluate(name => App.showTab(name), name);
const clicks = page => page.evaluate(() => window.printJobs);
const open = (page, room = full, date = night) => page.evaluate(args => App.openCoverPacket(args), { room, date });
const ready = page => page.waitForFunction(() => !document.querySelector('#btnPrint').disabled);
const labels = page => page.locator(list).allTextContents();
const selectRoom = (page, room) => page.selectOption('#coverRoom', room);
const jump = (page, room) => page.selectOption('#coverCurrent', room);
const toggle = (page, name, checked) => page.locator('[data-cover-include="' + name + '"]').setChecked(checked);
const refresh = (page, fn, args) => page.evaluate(([fn, args]) => {
  const saved = Season.fromJson(App.snapshotJson());
  (0, eval)('(' + fn + ')')(saved, args);
  App.openSeason(Season.toJson(saved), { refresh: true });
}, [fn.toString(), args]);

async function mounted(browser, { locked = true, width = 1280, many } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  onAppDialog(page, d => {
    if (d.type() === 'beforeunload') return d.accept();
    if (d.title?.() !== 'Unapplied changes') return d.dismiss();
  });
  await page.route('http://127.0.0.1:8765/**', route => {
    const file = path.join(app, path.basename(new URL(route.request().url()).pathname));
    const contentType = mime[path.extname(file)];
    return contentType && fs.existsSync(file) ? route.fulfill({ path: file, contentType }) : route.fulfill({ status: 404 });
  });
  await page.goto(url);
  await page.evaluate(() => {
    App.today = () => '2026-11-03';
    window.printJobs = [];
    window.print = () => window.printJobs.push([...document.querySelectorAll('#report .sheet:not(.emptysheet,.skip)')]
      .map(s => [s.dataset.binderReport, s.dataset.binderRoom, s.dataset.blankForm]));
  });
  await page.setInputFiles('#splashFiles', { name: 'awana-2026-27-TEST.json', mimeType: 'application/json', buffer: Buffer.from(testFile({ many })) });
  await page.waitForFunction(() => App.season && App.master?.people.length);
  await page.evaluate(({ locked, night }) => {
    App.today = () => locked ? night : '2026-11-03';
    if (locked) TeamPlan.lock(App.season, 'Q2', night);
    App.refresh();
  }, { locked, night });
  return { page, ctx, errors };
}
const boxes = pdf => [...pdf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)]
  .map(m => [Math.round(m[1]), Math.round(m[2])]);

(async () => {
  const browser = await chromium.launch();
  let passed = 0, failed = 0;
  async function test(name, fn, options) {
    let session;
    try {
      session = await mounted(browser, options);
      await fn(session.page, session.ctx);
      assert.deepEqual(session.errors, []);
      passed++;
      console.log('  ok   ' + name);
    } catch (err) {
      failed++;
      const frame = String(err.stack || '').split('\n').find(l => l.includes('cover-packet-browser.test.js'));
      console.log('  FAIL ' + name + '\n       ' + err.message.split('\n')[0] + (frame ? '\n       at ' + frame.trim() : ''));
    } finally { await session?.ctx.close(); }
  }

  await test('Tonight opens the full class and Chromium prints the expected page order and orientation', async page => {
    await tab(page, 'todo');
    await page.selectOption('.tonightstrip [data-myclass]', full);
    await page.getByRole('button', { name: 'Cover this class tonight' }).click();
    assert.equal(await page.inputValue(packet), 'bundle:cover');
    assert.equal(await page.inputValue('#coverNight'), night);
    assert.equal(await page.inputValue('#coverScope'), 'one');
    assert.equal(await page.inputValue('#coverRoom'), full);
    assert.equal(await page.locator('#coverRoom').getAttribute('multiple'), null);
    assert.equal(await page.evaluate(() => App.myClass.get()), null);
    const expected = ['noteSheets', 'noteSheets', 'attendance', 'attendance', ...Array(21).fill('progressSheets')];
    assert.deepEqual(await page.locator(sheet).evaluateAll(es => es.map(s => s.dataset.binderReport)), expected);
    assert.equal((await labels(page)).length, expected.length);
    assert.doesNotMatch((await labels(page)).join(), /TEST Sparks|Emergency|Volunteer|No photos/i);
    await page.emulateMedia({ media: 'print' });
    assert(await page.locator('#coverPicker').isHidden());
    assert.equal(await page.locator(sheet + ':visible').count(), expected.length);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    assert.deepEqual(boxes(pdf), expected.map(id => id === 'attendance' ? [792, 612] : [612, 792]));
    const text = spawnSync('pdftotext', ['-raw', '-', '-'], { input: pdf, encoding: 'utf8' });
    if (text.error?.code === 'ENOENT') console.log('       PDF text check skipped: pdftotext is unavailable');
    else {
      assert.equal(text.status, 0, text.stderr);
      const pages = text.stdout.split('\f').filter(p => p.trim());
      assert.equal(pages.length, expected.length);
      pages.forEach((p, i) => assert.match(p, i < 2 ? /\bWorkers\s+Not\s+Available\b/ : i < 4 ? /Q2 Attendance/ : /Book:/, 'PDF page ' + i + ' text starts: ' + p.slice(0, 200)));
    }
  });

  await test('Binders opens the packet, class order controls separate jobs, with notes and emergency choices by packet', async page => {
    await tab(page, 'reports');
    await page.click('#rSubs [data-rsub="binders"]');
    await page.getByRole('button', { name: 'Cover a class', exact: true }).click();
    await selectRoom(page, full);
    await page.selectOption('#coverScope', 'all');
    assert.deepEqual(await page.locator('#coverCurrent option').evaluateAll(es => es.map(e => e.value)), roomOrder);
    assert.equal(await page.inputValue('#coverCurrent'), puggles);
    assert.match((await labels(page))[0], /Coaches notes/);
    assert.doesNotMatch((await labels(page)).join(), /progress/i);
    await page.click('#coverNext');
    assert.equal(await page.inputValue('#coverCurrent'), full);
    assert.doesNotMatch((await labels(page)).join(), /Coaches notes/);
    await toggle(page, 'notesEvery', true);
    assert.match((await labels(page))[0], /Coaches notes/);
    await page.getByText('Emergency pages by class').click();
    await page.locator('[data-cover-emergency="' + full + '"]').check();
    assert.match(await page.locator('#coverEmergencyChoices').innerText(), /Contact and medical details for Sparks A will print/);
    assert.equal((await labels(page)).filter(l => l.includes('Emergency')).length, 1);
    for (const room of roomOrder) {
      await jump(page, room);
      await ready(page);
      await page.click('#btnPrint');
    }
    const jobs = await clicks(page);
    assert.equal(jobs.length, roomOrder.length);
    jobs.forEach((job, i) => {
      assert(job.every(([, room]) => room === roomOrder[i]));
      assert.equal(job.filter(([id]) => id === 'binderClass').length, roomOrder[i] === full ? 1 : 0);
    });
    assert.match(await page.locator('#coverSummary').innerText(), /Sparks B .* Printed/);
    await page.selectOption('#coverScope', 'one');
    assert.equal(await page.inputValue('#coverRoom'), full);
    assert(await page.locator('#coverNavigation').isHidden());
    await page.selectOption('#coverScope', 'all');
    assert.equal(await page.inputValue('#coverCurrent'), mixed);
  });

  await test('same-file refresh keeps an empty chosen class and renders blank forms, including mixed progress beforehand', async page => {
    await open(page, mixed);
    const metadata = () => page.locator(sheet + '[data-binder-report="progressSheets"]').evaluateAll(es => es.map(s => s.dataset.blankForm));
    assert.deepEqual(await metadata(), ['true', 'false']);
    assert.match((await labels(page)).join(), /Blank progress form/);
    await refresh(page, s => { delete s.progress['TEST Filled']; });
    assert.deepEqual(await metadata(), ['true', 'true']);
    assert.match((await labels(page)).join(), /Sparks B · Attendance sheet/);
    await refresh(page, (s, room) => {
      for (const p of App.master.people.filter(p => Model.room(p) === room)) delete s.roster.people[p[Model.X.ID]];
    }, mixed);
    assert.equal(await page.inputValue('#coverRoom'), mixed);
    assert.deepEqual(await metadata(), ['true', 'true', 'true']);
    assert.match((await labels(page)).join(), /Blank attendance form/);
    assert.equal(await page.locator('[data-cover-emergency="' + mixed + '"]').count(), 0);
    // wait until the report has drawn, so this negative check cannot pass on an empty page
    await page.waitForFunction(() => document.querySelectorAll('#report .sheet').length > 0 && document.getElementById('report').innerText.length > 0);
    assert.doesNotMatch(await page.locator('#report').innerText(), /TEST Blank|TEST Filled/);
    await selectRoom(page, puggles);
    assert.doesNotMatch((await labels(page)).join() + await page.locator('#coverStatus').innerText(), /progress/i);
    await refresh(page, s => { s.roster.people = {}; });
    assert.match((await labels(page)).join(), /Blank attendance form/);
    assert.deepEqual(await metadata(), []);
  });

  await test('same-file refresh to an empty roster prints blank Sparks forms', async page => {
    await open(page, full);
    await toggle(page, 'notes', false);
    await ready(page);
    // the report is drawn lazily after Print is enabled: wait for the first child's sheet before reading the text
    await page.waitForFunction(() => /TEST Sparks 01/.test(document.getElementById('report').innerText));
    assert.match(await page.locator('#report').innerText(), /TEST Sparks 01/);
    await refresh(page, s => { s.roster.people = {}; });
    assert.equal(await page.evaluate(() => App.master.people.length), 0);
    assert.equal(await page.inputValue('#coverRoom'), full);
    await ready(page);
    await page.click('#btnPrint');
    assert.deepEqual(await clicks(page), [[
      ['attendance', full, 'true'],
      ['progressSheets', full, 'true'],
      ['progressSheets', full, 'true'],
      ['progressSheets', full, 'true']
    ]]);
  }, { many: 1 });

  await test('page picks and every response to the quarter lock prompt preserve the matching packet', async page => {
    await open(page);
    await page.click('#btnReportOptions');
    assert.doesNotMatch(await page.locator('#reportPageOptions').innerText(), /TEST Sparks/);
    await page.click('#pgNone');
    await page.click('#pgDone');
    assert(await page.locator('#btnPrint').isDisabled());
    assert.deepEqual(await labels(page), []);
    await page.click('#btnReportOptions');
    await page.locator('[data-pg="2"]').check();
    await page.click('#pgDone');
    const wanted = await labels(page);
    assert.equal(wanted.length, 1);
    await page.click('#btnPrint');
    await page.click('#lockAskCancel');
    assert.deepEqual(await clicks(page), []);
    assert.doesNotMatch(await page.locator('#coverSummary').innerText(), /Printed/);
    await page.click('#btnPrint');
    await page.click('#lockAskPrint');
    assert.equal((await clicks(page)).length, 1);
    await page.click('#btnPrint');
    await page.click('#lockAskLock');
    await page.waitForFunction(() => window.printJobs.length === 2);
    assert.deepEqual(await labels(page), wanted);
    assert.deepEqual(await clicks(page), [[['attendance', full, 'false']], [['attendance', full, 'false']]]);
    assert.equal(await page.evaluate(() => TeamPlan.stateOf(App.season, App.calendar, 'Q2', App.today())), 'locked');
  }, { locked: false });

  await test('a busy draw disables Print until its list matches the current packet', async page => {
    const pending = await page.evaluate(({ room, date }) => {
      App.openCoverPacket({ room, date });
      return [document.getElementById('btnPrint').disabled, document.getElementById('myClassPages').hidden, window.printJobs.length];
    }, { room: full, date: night });
    assert.deepEqual(pending, [true, true, 0]);
    await ready(page);
    assert.equal((await labels(page)).filter(l => l.includes('Progress sheet')).length, 31);
  }, { many: 31 });

  for (const state of ['cancelled', 'planned']) {
    await test('a ' + state + ' night stays selected and blocks Print until a meeting night is picked', async page => {
      await refresh(page, (s, { night, state }) => {
        const i = s.calendar.findIndex(r => r.Date === night);
        s.calendar[i] = Calendar.setState(s.calendar[i], state, state === 'cancelled' ? 'TEST weather' : '');
        s.attendance[night] = { 'TEST Puggle': { a: true } };
      }, { night, state });
      await tab(page, 'todo');
      await page.selectOption('.tonightstrip [data-myclass]', full);
      await page.click('[data-tonight="cover"]');
      assert.equal(await page.inputValue('#coverNight'), night);
      assert.match(await page.locator('#coverStatus').innerText(), state === 'cancelled' ? /cancelled \(TEST weather\)/ : /has no club/);
      assert.deepEqual(await labels(page), []);
      assert(await page.locator('#btnPrint').isDisabled());
      await page.selectOption('#coverNight', otherNight);
      await ready(page);
      assert((await labels(page)).length);
    });
  }

  await test('no calendar disables Print even when there is legacy attendance', async page => {
    await refresh(page, (s, night) => {
      s.calendar = [];
      s.attendance[night] = { 'TEST Puggle': { a: true } };
    }, night);
    await open(page, full, '');
    assert.equal(await page.locator('#coverNight option').count(), 0);
    assert.match(await page.locator('#coverStatus').innerText(), /No club nights/);
    assert(await page.locator('#btnPrint').isDisabled());
  });

  await test('leaving hides the packet, Tonight restores it, and Done clears it', async page => {
    await open(page);
    await page.selectOption('#coverNight', otherNight);
    await page.selectOption('#coverScope', 'all');
    await jump(page, mixed);
    await page.evaluate(() => App.locationViews.reports.open({ report: 'attendance' }));
    assert.equal(await page.locator('#rSel option[value="bundle:cover"]').count(), 0);
    await tab(page, 'todo');
    await page.selectOption('.tonightstrip [data-myclass]', full);
    await page.click('[data-tonight="cover"]');
    assert.equal(await page.inputValue('#coverNight'), otherNight);
    assert.equal(await page.inputValue('#coverCurrent'), mixed);
    await page.click('#coverDone');
    assert.equal(await page.locator('#rSel option[value="bundle:cover"]').count(), 0);
    await open(page);
    assert.equal(await page.inputValue('#coverNight'), night);
    assert.equal(await page.inputValue('#coverScope'), 'one');
  });

  await test('a held attendance draft can stay, apply, or discard before opening the packet', async page => {
    await tab(page, 'attend');
    await page.locator('#attHold').check();
    const edit = () => page.evaluate(night => {
      Season.setMark(App.season, night, 'TEST Puggle', 'a', !App.season.attendance[night]?.['TEST Puggle']?.a, 'Puggles');
      App.changed();
    }, night);
    await edit();
    assert(await page.evaluate(() => App.draftPending()));
    await open(page);
    await page.getByRole('button', { name: 'Stay here' }).click();
    assert.equal(await page.evaluate(() => App.tab), 'attend');
    await open(page);
    await page.getByRole('button', { name: 'Apply and continue' }).click();
    assert.equal(await page.inputValue(packet), 'bundle:cover');
    assert.equal(await page.evaluate(night => App.season.attendance[night]['TEST Puggle'].a, night), 1);
    await page.click('#coverDone');
    await tab(page, 'attend');
    await edit();
    await open(page);
    await page.getByRole('button', { name: 'Discard and continue' }).click();
    assert.equal(await page.inputValue(packet), 'bundle:cover');
    assert.equal(await page.evaluate(night => App.season.attendance[night]['TEST Puggle'].a, night), 1);
  });

  await test('replacement, merge and delayed adopt invalidate packet callbacks', async page => {
    await tab(page, 'attend');
    const held = await page.evaluate(() => {
      const json = App.snapshotJson();
      App.resolveDraft = again => { window.lateCover = again; return false; };
      return json;
    });
    await open(page);
    assert.equal(await page.evaluate(() => App.tab), 'attend');
    await page.evaluate(text => {
      App.resolveDraft = () => true;
      App.openSeason(text, { discardOk: true });
      window.lateCover();
    }, held);
    assert.equal(await page.locator('#rSel option[value="bundle:cover"]').count(), 0);
    await open(page);
    await page.evaluate(() => App.mergeIn.apply(Season.fromJson(App.snapshotJson())));
    assert.equal(await page.locator('#rSel option[value="bundle:cover"]').count(), 0);

    const roster = await page.evaluate(() => Model.toCsv(App.master));
    await page.reload();
    await page.setInputFiles('#splashFiles', { name: 'roster-TEST.csv', mimeType: 'text/csv', buffer: Buffer.from(roster) });
    await page.waitForFunction(() => App.master?.people.length);
    await tab(page, 'attend');
    await page.evaluate(() => { window.startButton = document.getElementById('btnStartSeason'); });
    await page.evaluate(text => App.openSeason(text, { discardOk: true }), held);
    await open(page);
    await page.evaluate(() => { App.ask.form = async () => ({ year: '2026-27' }); window.startButton.click(); });
    await page.waitForFunction(() => !document.querySelector('#rSel option[value="bundle:cover"]'));
  });

  await test('a locked packet session has no persisted or network effects and fits a 390px phone', async (page, ctx) => {
    await tab(page, 'reports');
    const snapshot = async () => [
      await page.evaluate(async () => ({
        json: App.snapshotJson(), dirty: App.dirty(), bundles: Reports.bundlesOf(App.season),
        saved: JSON.stringify(App.season.config.bundles), storage: { ...localStorage }, session: { ...sessionStorage },
        databases: await indexedDB.databases(), cookie: document.cookie, url: location.href, history: history.length,
        view: App.locationViews.reports.get()
      })), await ctx.cookies()
    ];
    const before = await snapshot(), requests = [];
    page.on('request', request => requests.push(request.url()));
    await open(page);
    assert.deepEqual(await page.evaluate(() => App.locationViews.reports.get()), { bundle: 'active' });
    await page.selectOption('#coverNight', otherNight);
    await page.selectOption('#coverScope', 'all');
    await jump(page, mixed);
    await toggle(page, 'notesEvery', true);
    await page.getByText('Emergency pages by class').click();
    await page.locator('[data-cover-emergency="' + mixed + '"]').check();
    await page.locator('[data-cover-emergency="' + mixed + '"]').uncheck();
    await page.selectOption('#coverScope', 'one');
    await page.click('#btnReportOptions');
    await page.locator('[data-pg="0"]').uncheck();
    await page.click('#pgDone');
    await page.click('#btnPrint');
    assert.equal((await clicks(page)).length, 1);
    assert.doesNotMatch((await labels(page)).join(), /TEST Sparks|TEST Filled|TEST Blank/);
    const measurement = await page.locator('#coverPicker').evaluate(panel => ({
      wrap: panel.scrollWidth <= panel.clientWidth + 1,
      controls: [...panel.querySelectorAll('select, button, label, summary')]
        .filter(e => e.getClientRects().length).every(e => e.getBoundingClientRect().height >= 44)
    }));
    assert.deepEqual(measurement, { wrap: true, controls: true });
    for (const [id, label] of [['coverNight', 'Night'], ['coverScope', 'Classes']]) {
      const picker = page.locator('#' + id);
      await picker.waitFor({ state: 'visible' });
      assert.deepStrictEqual(await picker.evaluate(select => Array.from(select.labels, label =>
        Array.from(label.childNodes).filter(node => node.nodeType === Node.TEXT_NODE)
          .map(node => node.textContent).join('').trim())), [label]);
    }
    await page.click('#coverDone');
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual(requests, []);
  }, { width: 390 });

  await browser.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})().catch(err => { console.error(err); process.exit(1); });

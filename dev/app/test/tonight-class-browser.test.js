// N85: Tonight's class, attendance and sign-offs, and the standard Class binder. Invented TEST data only.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
require('./lib/app-dialogs'); // This test drives the app dialogs directly.
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), fixtures = path.join(app, '..', 'test-data');
const data = path.join(fixtures, fs.readdirSync(fixtures).find(f => /TEST.*\.json$/.test(f)));
const url = 'http://127.0.0.1:8765/index.html';
const contentTypes = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const btn = kind => '#myClassBar [data-class-step="' + kind + '"]';
const pick = '.tonightstrip [data-myclass]', openButton = '.tonightstrip [data-tonight="myclass"]';
const summaries = ['Attendance sheets', 'Emergency, medical and photos', 'Volunteer contact list'];
const tab = (page, name) => page.evaluate(name => App.showTab(name), name);
const openClass = async (page, room) => {
  await tab(page, 'todo');
  await page.selectOption(pick, room);
  await page.click(openButton);
};
const keep = page => page.evaluate(() => App.myClass.get());
const choose = (page, label) => page.getByRole('button', { name: label, exact: true }).click();
const adjustDate = (date, change) => {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + change);
  return d.toISOString().slice(0, 10);
};
const syncFile = (page, fn, value) => page.evaluate(([code, value]) => {
  const file = Season.fromJson(App.snapshotJson());
  (0, eval)(code)(file, value);
  App.openSeason(Season.toJson(file), { refresh: true });
}, ['(' + fn.toString() + ')', value]);
const setClosed = (page, date, state, mark = false) => syncFile(page, (s, { date, state, mark }) => {
  const row = s.calendar.findIndex(r => r.Date === date && Calendar.countsNight(r));
  s.config.clubDay = Calendar.weekday(date);
  s.calendar[row] = Calendar.setState(s.calendar[row], state, 'TEST weather');
  delete s.calendar[row]['Recorded Night'];
  if (!mark) delete s.attendance[date];
}, { date, state, mark });

(async () => {
  const browser = await chromium.launch();
  const logUnexpectedDisconnect = () => console.error('N85 diagnostic: browser disconnected unexpectedly');
  browser.on('disconnected', logUnexpectedDisconnect);
  const nativeDialogs = [];
  process.on('exit', () => {
    if (nativeDialogs.length && process.env.AWANA_NATIVE_DIALOGS !== 'allow') {
      console.error('Unexpected native dialogs: ' + nativeDialogs.join(', '));
      process.exitCode = 1;
    }
  });
  const run = async (today, width = 1280) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    const page = await ctx.newPage(), errors = [];
    let update = false;
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => {
      if (d.type() === 'beforeunload') return d.accept();
      if (['alert', 'confirm', 'prompt'].includes(d.type())) nativeDialogs.push(d.type());
      return d.dismiss();
    });
    await page.route('http://127.0.0.1:8765/**', route => {
      const request = new URL(route.request().url()), ext = path.extname(request.pathname);
      if (!contentTypes[ext]) return route.fulfill({ status: 404, body: '' });
      const file = path.join(app, path.basename(request.pathname));
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
      if (update && ext === '.html' && request.searchParams.has('_')) {
        const html = fs.readFileSync(file, 'utf8').replace(/<meta name="app-version" content="[^"]+">/, '<meta name="app-version" content="9.9.9">');
        return route.fulfill({ contentType: 'text/html', body: html });
      }
      return route.fulfill({ path: file, contentType: contentTypes[ext] });
    });
    await page.goto(url);
    await page.evaluate(today => { if (today) App.today = () => today; }, today);
    await page.setInputFiles('#splashFiles', [data]);
    await page.waitForFunction(() => App.season && /\d+ active/.test(document.getElementById('status').textContent));
    return { page, ctx, errors, offerUpdate: () => { update = true; } };
  };
  const probe = await run();
  const { night, room, other, puggles } = await probe.page.evaluate(() => {
    const nights = App.calendar.filter(Calendar.isNight);
    const kids = Reports.kids(App.master);
    const rooms = Reports.roomsOf(kids);
    const room = rooms.find(r => Model.groupOf(r) === 'Sparks' && kids.filter(p => Model.room(p) === r).length > 1);
    return { night: nights[Math.floor(nights.length / 2)].Date, room,
      other: rooms.find(r => Model.groupOf(r) === 'Sparks' && r !== room),
      puggles: rooms.find(r => Model.groupOf(r) === 'Puggles') };
  });
  assert.deepStrictEqual(probe.errors, []);
  await probe.ctx.close();
  assert(night && room && other && puggles, 'TEST fixture needs several nights, two Sparks classes and Puggles');

  let passed = 0, failed = 0;
  async function test(name, fn, today = night, width) {
    let env;
    try {
      env = await run(today, width);
      await fn(env.page, env);
      assert.deepStrictEqual(env.errors, []);
      passed++;
      console.log('  ok   ' + name);
    } catch (e) {
      failed++;
      console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]);
      console.error('N85 diagnostic:', e.stack);
    } finally {
      if (env) await env.ctx.close();
    }
  }

  await test('Meeting strip preserves summary, Go controls and To do badge, and opens an unentered night', async page => {
    await syncFile(page, (s, d) => { delete s.attendance[d]; }, night);
    await tab(page, 'todo');
    const meeting = await page.evaluate(() => App.tonight()), beforeBadge = await page.textContent('#todoBadge');
    const strip = await page.textContent('.tonightstrip');
    assert(strip.includes('classes entered ' + meeting.roomsEntered + ' of ' + meeting.rooms));
    assert(strip.includes('games entered ' + meeting.gamesEntered + ' of ' + meeting.games));
    assert(strip.includes('awards to announce ' + meeting.toAnnounce));
    assert.strictEqual(await page.locator('.tonightstrip').getByRole('button', { name: 'Go', exact: true }).count(), 3);
    assert(await page.locator(openButton).isDisabled());
    await page.evaluate(d => { App.today = () => d; App.showTab('todo'); }, adjustDate(night, 2));
    assert.strictEqual(await page.evaluate(() => App.tonight()), null);
    assert.strictEqual(await page.textContent('#todoBadge'), beforeBadge);
    await page.evaluate(d => { App.today = () => d; }, adjustDate(night, 1));
    assert.deepStrictEqual(await page.evaluate(() => App.tonight()), meeting);
    await page.evaluate(d => { App.today = () => d; }, night);
    await openClass(page, room);
    assert.strictEqual(await page.inputValue('#attDate'), night);
    assert.strictEqual(await page.inputValue('#attRoom'), room);
    assert.match(await page.textContent('#myClassBar'), /tonight.*nothing entered yet/);
    assert.strictEqual(await page.getAttribute(btn('attend'), 'aria-current'), 'page');
    assert(await page.locator(btn('attend')).isDisabled());
  });

  await test('Walk the class, preview its binder, and return without writing to the file or browser storage', async page => {
    const snapshot = () => page.evaluate(() => ({
      local: { ...localStorage }, session: { ...sessionStorage }, url: location.href,
      file: App.snapshotJson(), history: App.season.history.length, dirty: App.dirty()
    }));
    const before = await snapshot();
    await openClass(page, room);
    assert.deepStrictEqual(Object.keys(await keep(page)).sort(), ['date', 'entered', 'gen', 'missing', 'room', 'state']);
    assert(await page.evaluate(() => !App.master.people.some(p => Object.values(App.myClass.get()).includes(p[Model.X.ID]))));
    await page.click(btn('person'));
    assert.strictEqual(await page.inputValue('#peClass'), room);
    assert.strictEqual(await page.evaluate(() => App.personSub()), 'progress');
    const first = await page.inputValue('#pePerson');
    await page.click('#btnPeNext');
    assert.notStrictEqual(await page.inputValue('#pePerson'), first);
    assert(await page.evaluate(() => [...document.querySelector('#pePerson').options].every(o => {
      const person = App.master.people.find(p => p[Model.X.ID] === o.value);
      return Model.room(person) === App.myClass.get().room && Model.isActive(person);
    })));
    await page.click(btn('reports'));
    assert.strictEqual(await page.inputValue('#oRoomSel'), room);
    assert.match(await page.textContent('#myClassPages'), /Emergency, medical and photos/);
    await page.click(btn('attend'));
    assert.strictEqual(await page.inputValue('#attDate'), night);
    assert.strictEqual(await page.inputValue('#attRoom'), room);
    assert.strictEqual(await page.locator('#myClassBar').count(), 1);
    assert.deepStrictEqual(await snapshot(), before);
  });

  await test('Change, explicit class and night pickers, arrows, All, direct link and Done', async page => {
    await openClass(page, room);
    await tab(page, 'todo');
    assert.strictEqual(await page.textContent(openButton), 'Open my class (' + room + ')');
    await page.click(openButton);
    assert.strictEqual(await page.inputValue('#attRoom'), room);
    await tab(page, 'todo');
    await page.click('[data-tonight="change"]');
    await page.selectOption(pick, other);
    await page.click(openButton);
    assert.strictEqual((await keep(page)).room, other);
    await page.selectOption('#attRoom', other);
    await page.selectOption('#attRoom', room);
    await page.click('#attRoomNext');
    assert.strictEqual((await keep(page)).room, await page.inputValue('#attRoom'));
    await page.selectOption('#attRoom', room);
    await page.click('#attNightNext');
    assert.strictEqual((await keep(page)).state, 'ahead');
    const ahead = await page.inputValue('#attDate');
    assert.strictEqual((await keep(page)).date, ahead);
    await page.selectOption('#attDate', night);
    await page.click(btn('person'));
    await page.selectOption('#peClass', other);
    await page.selectOption('#peClass', 'All');
    assert.strictEqual((await keep(page)).room, other);
    await page.evaluate(() => App.showPerson(App.master.people.find(p => Model.room(p) !== App.myClass.get().room)[Model.X.ID]));
    assert.match(await page.textContent('#myClassBar'), /This page shows All/);
    await page.click(btn('reports'));
    await page.click('#btnReportOptions');
    await page.selectOption('#oRoomSel', room);
    await page.click('#pgDone');
    assert.strictEqual((await keep(page)).room, room);
    await page.click('#btnReportOptions');
    await page.selectOption('#oRoomSel', '');
    await page.click('#pgDone');
    assert.strictEqual((await keep(page)).room, room);
    await page.click(btn('done'));
    assert.strictEqual(await keep(page), null);
    assert.strictEqual(await page.locator('#myClassBar').count(), 0);
    assert.strictEqual(await page.locator('#myClassPages li').count(), 0);
  });

  for (const state of ['cancelled', 'planned']) {
    await test('The ' + state + ' strip takes precedence and offers Sign-offs and Print preview', async page => {
      await setClosed(page, night, state);
      assert.strictEqual(await page.evaluate(() => App.tonight()), null);
      await tab(page, 'todo');
      const strip = await page.textContent('.tonightoff');
      assert(strip.includes(state === 'cancelled' ? 'Cancelled: TEST weather' : '(No club)'));
      assert(strip.includes('Sign-offs and prints still open'));
      assert(!strip.includes('classes entered'));
      await openClass(page, room);
      assert.strictEqual(await page.evaluate(() => App.tab), 'person');
      assert.strictEqual((await keep(page)).date, '');
      assert(await page.locator(btn('attend')).isDisabled());
      await page.click(btn('reports'));
      assert.match(await page.textContent('#myClassPages'), /Emergency, medical and photos/);
    });
  }

  await test('An eligible closed strip supersedes a legacy summary on the same date with retained attendance', async page => {
    await syncFile(page, (s, d) => {
      const child = Reports.kids(App.master)[0];
      Season.setMark(s, d, child[Model.X.ID], 'a', 1);
    }, night);
    await setClosed(page, night, 'cancelled', true);
    assert.strictEqual(await page.evaluate(() => App.tonight().date), night);
    await tab(page, 'todo');
    assert.match(await page.textContent('.tonightoff'), /Cancelled: TEST weather/);
    assert.strictEqual(await page.locator('.tonightoff [data-tonight="attend"]').count(), 0);
    await openClass(page, room);
    assert.strictEqual(await page.evaluate(() => App.tab), 'person');
    assert.strictEqual((await keep(page)).date, '');
  });

  await test('Past attendance and Today sign-off retain their distinct dates, including a later historical cancellation', async page => {
    const today = adjustDate(night, 1);
    await openClass(page, room);
    assert.match(await page.textContent('#myClassBar'), /past night/);
    const mark = page.locator('#attendWrap input[data-m="a"]').first();
    const id = await mark.evaluate(e => e.closest('tr').dataset.id);
    if (await mark.isChecked()) await mark.uncheck();
    await mark.check();
    assert(await page.evaluate(([night, today, id]) => App.season.attendance[night][id].a && !App.season.attendance[today]?.[id]?.a, [night, today, id]));
    await page.click('#attNightPrev');
    assert((await keep(page)).date < night);
    await page.click('#attNightNext');
    await page.click(btn('person'));
    const todayButton = page.locator('#progressWrap button[data-today]').first();
    const { key, scope } = await todayButton.evaluate(e => e.closest('.pcell').querySelector('input').dataset);
    await todayButton.click();
    assert.strictEqual(await page.locator('#progressWrap input[data-key="' + key + '"][data-scope="' + scope + '"]').inputValue(), today);
    await tab(page, 'calendar');
    await setClosed(page, night, 'cancelled', true);
    assert(await page.evaluate(([d, id]) => App.season.attendance[d][id].a, [night, id]));
    await tab(page, 'person');
    assert.match(await page.textContent('#myClassBar'), /is cancelled \(TEST weather\)/);
    assert.strictEqual((await keep(page)).date, '');
    assert(await page.locator(btn('attend')).isDisabled());
  }, adjustDate(night, 1));

  for (const decision of ['Apply', 'Discard']) {
    await test('Stay keeps the held mark and class; ' + decision + ' continues to Sign-offs', async page => {
      await openClass(page, room);
      await page.check('#attHold');
      const mark = page.locator('#attendWrap input[data-m="a"]').first();
      const before = await mark.isChecked(), context = await keep(page);
      await mark.setChecked(!before);
      await page.click(btn('person'));
      await choose(page, 'Stay here');
      assert.strictEqual(await mark.isChecked(), !before);
      const after = await keep(page);
      assert.strictEqual(after.room, context.room);
      assert.strictEqual(after.date, context.date);
      assert.strictEqual(await page.evaluate(() => App.tab), 'attend');
      await page.click(btn('person'));
      await choose(page, decision + ' and continue');
      await page.waitForFunction(() => App.tab === 'person');
      await page.click(btn('attend'));
      assert.strictEqual(await mark.isChecked(), decision === 'Apply' ? !before : before);
    });
  }

  await test('Same-file refresh and a declined file switch keep context; a TEST file selected through Import clears it once', async page => {
    await openClass(page, room);
    await syncFile(page, () => {});
    assert.strictEqual((await keep(page)).room, room);
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'awana-n85-'));
    try {
      const filename = path.join(temp, 'awana-2026-27-TEST-20261126-010203.json');
      const json = await page.evaluate(room => {
        const file = Season.fromJson(App.snapshotJson());
        for (const p of App.master.people) {
          if (Model.room(p) === room) file.roster.people[p[Model.X.ID]].pc[Model.C.ROOM] = 'Sparks TEST Rename';
        }
        return Season.toJson(file);
      }, room);
      fs.writeFileSync(filename, json);
      await page.evaluate(() => {
        window.staleStep = document.querySelector('#myClassBar [data-class-step="person"]');
        const flash = App.flash;
        window.classClearNotices = 0;
        App.flash = (text, level) => { if (text.includes('My class was cleared')) window.classClearNotices++; flash(text, level); };
        App.season.config.clubDay = (Calendar.weekday(App.today()) + 1) % 7;
        App.commitScope(() => App.changed());
      });
      await page.setInputFiles('#fileAny', filename);
      await page.getByRole('button', { name: 'Discard and open' }).waitFor();
      await page.keyboard.press('Escape');
      assert.strictEqual((await keep(page)).room, room);
      await page.setInputFiles('#fileAny', filename);
      await choose(page, 'Discard and open');
      await page.waitForFunction(() => !App.myClass.get());
      assert.strictEqual(await page.evaluate(() => window.classClearNotices), 1);
      assert(await page.evaluate(() => { const before = App.tab; window.staleStep.click(); return App.tab === before; }));
      await tab(page, 'todo');
      assert.strictEqual(await page.locator(pick + ' option').filter({ hasText: 'Sparks TEST Rename' }).count(), 1);
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  });

  await test('Merge clears the kept class; a delayed Start a new data file also clears it', async page => {
    await openClass(page, room);
    await page.evaluate(() => App.mergeIn.apply(Season.fromJson(App.snapshotJson())));
    assert.strictEqual(await keep(page), null);
    // Capture the normal Start button using a roster-only import, then deliver its delayed action after opening a season.
    const season = await page.evaluate(() => App.snapshotJson());
    const roster = await page.evaluate(() => Model.toCsv(App.master));
    await page.reload();
    await page.evaluate(d => { App.today = () => d; }, night);
    await page.setInputFiles('#splashFiles', { name: 'roster-TEST.csv', mimeType: 'text/csv', buffer: Buffer.from(roster) });
    await page.waitForFunction(() => App.master?.people.length);
    await tab(page, 'attend');
    await page.evaluate(() => { window.startButton = document.querySelector('#btnStartSeason'); });
    await page.evaluate(text => App.openSeason(text, { discardOk: true }), season);
    await openClass(page, room);
    await page.evaluate(() => { App.ask.form = async () => ({ year: '2026-27' }); window.startButton.click(); });
    await page.waitForFunction(() => !App.myClass.get());
    assert.strictEqual(await page.locator('#myClassBar').count(), 0);
  });

  await test('Same-file class removal disables every step, empties the binder and offers recovery', async page => {
    await openClass(page, room);
    await page.click(btn('reports'));
    await syncFile(page, (s, r) => {
      for (const p of App.master.people.filter(p => Model.room(p) === r)) delete s.roster.people[p[Model.X.ID]];
    }, room);
    assert((await keep(page)).missing);
    assert.match(await page.textContent('#myClassBar'), /has no active children/);
    for (const step of ['attend', 'person', 'reports']) assert(await page.locator(btn(step)).isDisabled());
    assert(await page.locator('#btnPrint').isDisabled());
    assert.strictEqual(await page.locator('#report .sheet, #myClassPages li').count(), 0);
    await page.selectOption('#myClassBar [data-myclass]', other);
    await page.click(btn('replace'));
    assert.strictEqual((await keep(page)).room, other);
  });

  await test('Phone controls reach 44 pixels and the strip and bar wrap within the viewport', async page => {
    const fit = async selector => {
      const result = await page.evaluate(selector => ({
        heights: [...document.querySelectorAll(selector)].map(e => e.getBoundingClientRect().height),
        fits: document.documentElement.scrollWidth <= innerWidth
      }), selector);
      assert(result.heights.length && result.heights.every(h => h >= 44));
      assert(result.fits);
    };
    await tab(page, 'todo');
    await fit('.tonightstrip button, ' + pick);
    await openClass(page, room);
    await fit('#myClassBar button');
  }, night, 390);

  await test('Reload clears the context and Update now restores only the ordinary Attendance place', async (page, env) => {
    await openClass(page, room);
    await page.reload();
    assert.strictEqual(await keep(page), null);
    await page.evaluate(d => { App.today = () => d; }, night);
    await page.setInputFiles('#splashFiles', [data]);
    await page.waitForFunction(() => App.season);
    await openClass(page, room);
    await page.click('#attNightPrev');
    const date = await page.inputValue('#attDate');
    env.offerUpdate();
    await page.evaluate(() => App.updates.check());
    await page.locator('#updateNow').waitFor();
    const navigation = page.waitForNavigation();
    await page.click('#updateNow');
    await navigation;
    await page.waitForFunction(() => App.tab === 'attend' && App.season);
    assert.strictEqual(await page.inputValue('#attDate'), date);
    assert.strictEqual(await page.inputValue('#attRoom'), room);
    assert.strictEqual(await keep(page), null);
    assert.strictEqual(await page.locator('#myClassBar').count(), 0);
  });

  await test('The binder names each included sheet, follows exclusions and matches the standard binder PDF', async page => {
    await page.evaluate(() => { window.printCalls = 0; window.print = () => window.printCalls++; });
    await openClass(page, room);
    await page.click(btn('reports'));
    await page.waitForSelector('#myClassPages li');
    const labels = await page.locator('#myClassPages li').allTextContents();
    const childCount = await page.evaluate(r => Reports.kids(App.master).filter(p => Model.room(p) === r).length, room);
    const attendanceCount = await page.locator('#report [data-binder-report="attendance"]:not(.emptysheet)').count();
    const expectedAttendance = attendanceCount > 1 ? Array.from({ length: attendanceCount }, (_, i) => summaries[0] + ' ' + (i + 1)) : [summaries[0]];
    assert.deepStrictEqual(labels, expectedAttendance.concat(summaries.slice(1), Array.from({ length: childCount }, (_, i) => 'Progress sheets ' + (i + 1))));
    assert.strictEqual(await page.evaluate(() => window.printCalls), 0);
    const exclude = async () => {
      await page.click('#btnReportOptions');
      await page.uncheck('#reportPageOptions input[data-pg="0"]');
      await page.click('#pgDone');
    };
    await exclude();
    assert.strictEqual(await page.locator('#myClassPages li').count(), labels.length - 1);
    const included = await page.locator('#report .sheet:not(.emptysheet,.skip) h2').allTextContents();
    const pdf = async () => (await page.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
    await page.emulateMedia({ media: 'print' });
    assert(!(await page.locator('#myClassBar').isVisible()));
    assert(!(await page.locator('#myClassPages').isVisible()));
    const pages = await pdf();
    assert(pages > 0);
    await page.emulateMedia({ media: 'screen' });
    await page.click('#btnReportOptions');
    const quarter = await page.locator('#qWrap [aria-pressed="true"]').getAttribute('data-q');
    await page.click('#pgDone');
    await page.click(btn('done'));
    await page.selectOption('#rSel', { label: 'Class binder (bundle)' });
    await page.click('#btnReportOptions');
    await page.selectOption('#oRoomSel', room);
    await page.click('#qWrap [data-q="' + quarter + '"]');
    await page.click('#pgDone');
    await exclude();
    assert.deepStrictEqual(await page.locator('#report .sheet:not(.emptysheet,.skip) h2').allTextContents(), included);
    await page.emulateMedia({ media: 'print' });
    assert.strictEqual(await pdf(), pages);
  });

  await test('Puggles use Registration and get the standard binder even with custom bundles; Print asks about the quarter lock', async page => {
    await syncFile(page, s => {
      s.config.bundles = [{ name: 'TEST custom', items: [{ report: 'photos' }] }];
      s.attendance = {};
      s.games = {};
      if (s.config.teamPlan) s.config.teamPlan.locked = {};
    });
    await openClass(page, puggles);
    await page.click(btn('person'));
    assert.strictEqual(await page.evaluate(() => App.personSub()), 'registration');
    await page.evaluate(() => { window.printCalls = 0; window.print = () => window.printCalls++; });
    await page.click(btn('reports'));
    const labels = await page.locator('#myClassPages li').allTextContents();
    assert(labels.some(x => x === summaries[1]) && labels.some(x => x === summaries[2]));
    assert(!labels.some(x => x.startsWith('Progress sheets')));
    await page.click('#btnReportOptions');
    await page.locator('#qWrap [data-q]').last().click();
    await page.click('#pgDone');
    assert.strictEqual(await page.evaluate(() => window.printCalls), 0);
    await page.click('#btnPrint');
    await page.locator('#lockAskPrint').waitFor();
    await page.click('#lockAskPrint');
    assert.strictEqual(await page.evaluate(() => window.printCalls), 1);
    await page.click(btn('done'));
    assert.strictEqual(await page.locator('#rSel option').filter({ hasText: 'TEST custom' }).count(), 1);
    assert.strictEqual(await page.locator('#rSel option[value="bundle:myclass"]').count(), 0);
  });

  browser.off('disconnected', logUnexpectedDisconnect);
  await browser.close();
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });

// N88 browser verification uses only the invented TEST club and synthetic records.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open({ viewport: { width: 1100, height: 850 } }), { page, assert } = t;
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => {
    const { C, X } = Model;
    const child = (id, name, room, joined = '2026-09-02', active = '1') => ({
      [X.ID]: 'TEST-' + id, [C.FIRST]: 'TEST', [C.LAST]: name,
      [C.ROOM]: room, [X.FIRST_SEEN]: joined, [X.ACTIVE]: active
    });
    App.today = () => '2026-10-14';
    App.commitScope(() => {
      App.master.people.splice(0, App.master.people.length,
        child('Z', 'Zulu', 'Sparks 1'), child('B', 'Beta', 'Sparks 1'), child('A', 'Alpha', 'Sparks 1'),
        child('P', 'Present', 'Sparks 1'), child('U', 'Unknown', 'Sparks 1', ''),
        child('I', 'Inactive', 'Cubbies 1', '2026-09-02', '0'),
        child('O', 'Other', 'Sparks 2'), child('V', 'Volunteer', 'Volunteers'));
      const dates = ['09-02', '09-09', '09-16', '09-23', '09-30', '10-07', '10-14', '10-21'].map(d => '2026-' + d);
      const rows = dates.map(Date => ({ Date, Type: 'Club night', Quarter: 'Q1' }));
      Object.assign(rows[2], { 'No Club': '1', Cancelled: 'TEST private calendar note' });
      rows[4].Holiday = 'Easter week';
      App.calendar.splice(0, App.calendar.length, ...rows);
      App.season.config.carriedThrough = '';
      App.season.attendance = {};
      for (const i of [0, 1, 3, 4, 5, 6, 7]) Season.setMark(App.season, dates[i], 'TEST-P', 'a', true);
      for (const id of ['TEST-A', 'TEST-B']) Season.setMark(App.season, dates[0], id, 'a', true);
      Season.setMark(App.season, dates[3], 'TEST-O', 'a', true);
      App.importChanged('TEST attendance');
    });
    App.showTab('attend');
    App.locationViews.attend.open({ date: '2026-10-07', room: 'Sparks 1' });
  });

  const launch = page.getByRole('button', { name: 'Attendance follow-up', exact: true });
  const dialog = page.locator('#attendFollowup');
  const room = dialog.getByLabel('Class'), from = dialog.getByLabel('From'), through = dialog.getByLabel('Through');
  const threshold = dialog.getByLabel('Missed at least'), status = dialog.getByRole('status');
  const rows = dialog.locator('.followup-results table').first().locator('tbody tr');
  const close = () => dialog.getByRole('button', { name: 'Close', exact: true }).click();
  const empty = () => page.waitForFunction(() => {
    const d = document.querySelector('#attendFollowup');
    return !d.open && d.childNodes.length === 0;
  });
  const values = async () => [await room.inputValue(), await from.inputValue(), await through.inputValue(), await threshold.inputValue()];
  const names = () => rows.locator('td:first-child').allTextContents();

  await t.test('Attendance-only launcher, class fallback and default dates', async () => {
    assert.equal(await page.locator('[data-attend-followup]').count(), 1);
    await page.evaluate(() => App.showTab('todo'));
    assert.equal(await launch.isVisible(), false);
    await page.evaluate(() => App.showTab('attend'));
    await page.selectOption('#attRoom', 'Volunteers');
    await launch.click();
    assert.deepEqual(await values(), ['Sparks 1', '2026-09-02', '2026-10-13', '3']);
    assert.equal(await room.evaluate(el => document.activeElement === el), true);
    await close();
    await empty();
    assert.equal(await launch.evaluate(el => document.activeElement === el), true);
    await page.evaluate(() => {
      App.myClass.open('Sparks 2');
      App.locationViews.attend.open({ room: 'Volunteers' });
    });
    await launch.click();
    assert.equal(await room.inputValue(), 'Sparks 2');
    assert.deepEqual(await room.locator('option').allTextContents(), ['Sparks 1', 'Sparks 2']);
    await close();
    await empty();
    await page.selectOption('#attRoom', 'Sparks 1');
  });

  await t.test('shows sorted current runs, dates and reasons, and redraws each filter in place', async () => {
    await launch.click();
    assert.deepEqual(await values(), ['Sparks 1', '2026-09-02', '2026-10-13', '3']);
    assert.deepEqual(await dialog.getByRole('columnheader').allTextContents(),
      ['Name', 'Missed in a row', 'Since', 'Last present', 'Counted nights for this child']);
    assert.deepEqual(await names(), ['TEST Zulu', 'TEST Alpha', 'TEST Beta']);
    assert.deepEqual(await rows.first().locator('td').allTextContents(), ['TEST Zulu', '4', '9/2', 'not this season', '4']);
    assert.equal(await dialog.locator('.followup-counted').textContent(), '9/2, 9/9, 9/23, 10/7');
    assert.match(await dialog.locator('details[open]').textContent(), /9\/16 · Cancelled.*9\/30 · Easter week/s);
    assert.match(await dialog.textContent(), /1 other child.*Joining date not known.*TEST Unknown/s);
    assert.doesNotMatch(await dialog.textContent(), /TEST private calendar note|10\/14|10\/21/);
    assert.equal(await dialog.locator('tr :is(a,button,input,select,[tabindex])').count(), 0);
    await threshold.selectOption('4');
    assert.deepEqual(await names(), ['TEST Zulu']);
    await from.fill('2026-09-09');
    assert.match(await rows.textContent(), /No children meet the threshold/);
    await through.fill('2026-09-23');
    assert.match(await status.textContent(), /9\/9 to 9\/23 · 2 counted nights/);
    await room.selectOption('Sparks 2');
    assert.match(await status.textContent(), /Sparks 2 · .*1 counted night/);
    assert.match(await dialog.locator('details').textContent(), /Not entered for this class/);
    assert.equal(await page.evaluate(() => App.tab), 'attend');
    await page.keyboard.press('Escape');
    await empty();
  });

  await t.test('an unapplied Present tick leaves the preview on the applied run', async () => {
    await page.locator('#attHold').check();
    await page.locator('#attendWrap tr[data-id="TEST-A"] input[data-m="a"]').check();
    assert.equal(await page.evaluate(() => App.signoffReviewData().pending), true);
    await launch.click();
    assert.match(await status.textContent(), /Unapplied edits are excluded/);
    assert.deepEqual(await names(), ['TEST Zulu', 'TEST Alpha', 'TEST Beta']);
    await page.evaluate(() => App.refresh());
    assert.deepEqual(await names(), ['TEST Zulu', 'TEST Alpha', 'TEST Beta']);
    await close();
    await empty();
  });

  const snapshot = async () => [
    await page.evaluate(async () => ({
      json: App.snapshotJson(), dirty: App.dirty(), edit: App.editSeq(), pending: App.signoffReviewData().pending,
      storage: { ...localStorage }, session: { ...sessionStorage }, databases: await indexedDB.databases(),
      cache: await caches.keys(), cookie: document.cookie, url: location.href, browserHistory: history.length,
      history: App.season.history.length, undo: document.querySelector('#btnUndo').title, redo: document.querySelector('#btnRedo').title,
      places: App.trail.places(), placeKeys: Object.keys(App.places), view: App.locationViews.attend.get(),
      flags: Season.flagList(App.season), tab: App.tab, sub: App.sub, kept: App.myClass.get()
    })),
    await page.context().cookies()
  ];
  const outside = () => page.evaluate(() => {
    const body = document.body.cloneNode(true);
    body.querySelector('#attendFollowup').remove();
    return body.innerHTML;
  });
  const sameOutside = (actual, expected) => {
    let i = 0;
    while (i < actual.length && i < expected.length && actual[i] === expected[i]) i++;
    const around = s => JSON.stringify(s.slice(Math.max(0, i - 80), i + 120));
    assert.ok(actual === expected, 'outside changed near index ' + i + ' | actual: ' + around(actual) + ' | expected: ' + around(expected));
  };
  await t.test('preview stores nothing, makes no requests, cleans up and stays out of print', async () => {
    await page.mouse.move(0, 0);
    await page.waitForFunction(() => App.updates.state().last);
    await page.evaluate(() => new Promise(resolve => {
      let timer;
      const done = () => { observer.disconnect(); resolve(); };
      const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(done, 300); });
      observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      timer = setTimeout(done, 300);
    }));
    const before = await snapshot(), baseline = await outside(), requests = [];
    const record = request => requests.push(request.url());
    page.on('request', record);
    try {
      await launch.click();
      await room.selectOption('Sparks 2');
      await from.fill('2026-09-09');
      await through.fill('2026-10-07');
      await threshold.selectOption('2');
      await dialog.locator('summary').click();
      await dialog.locator('summary').click();
      assert.equal(await dialog.evaluate(d => {
        const ids = new Set(App.master.people.map(p => p[Model.X.ID]));
        return [...d.querySelectorAll('*')].some(el => [...el.attributes].some(a => a.name.startsWith('data-') && ids.has(a.value)));
      }), false);
      sameOutside(await outside(), baseline);
      await t.printed(async () => assert.equal(await dialog.evaluate(d => getComputedStyle(d).display), 'none'));
      await page.keyboard.press('Escape');
      await empty();
      sameOutside(await outside(), baseline);
      await launch.click();
      assert.deepEqual(await values(), ['Sparks 1', '2026-09-02', '2026-10-13', '3']);
      await close();
      await empty();
      assert.deepEqual(await snapshot(), before);
      sameOutside(await outside(), baseline);
      assert.deepEqual(requests, []);
    } finally {
      if (await dialog.evaluate(d => d.open)) await close();
      page.off('request', record);
    }
  });

  await t.test('flag mode ignores clicks inside and the phone layout wraps', async () => {
    await page.setViewportSize({ width: 390, height: 850 });
    await launch.click();
    const flags = await page.evaluate(() => Season.flagList(App.season).length);
    await page.evaluate(() => document.querySelector('#btnFlagMode').click());
    assert.equal(await page.locator('body').evaluate(b => b.classList.contains('flagmode')), true);
    await rows.first().locator('td').first().click();
    assert.equal(await page.locator('#dlg').evaluate(d => d.open), false);
    assert.equal(await page.evaluate(() => Season.flagList(App.season).length), flags);
    const layout = await dialog.evaluate(d => ({
      wrapped: new Set([...d.querySelectorAll('.followup-filters label')].map(el => el.offsetTop)).size > 1,
      touch: [...d.querySelectorAll('select, input, summary, button'), document.querySelector('[data-attend-followup]')]
        .every(el => el.getBoundingClientRect().height >= 44),
      pageFits: document.documentElement.scrollWidth <= innerWidth,
      dialogFits: d.scrollWidth <= d.clientWidth + 1
    }));
    assert.deepEqual(layout, { wrapped: true, touch: true, pageFits: true, dialogFits: true });
    await close();
    await empty();
    await page.evaluate(() => document.querySelector('#btnFlagMode').click());
  });

  await t.test('switching to another TEST file clears the preview and resets its classes', async () => {
    await launch.click();
    await page.evaluate(() => {
      const { C, X } = Model, season = Season.blank('2026-27');
      season.roster.people['TEST-New'] = {
        pc: { [C.FIRST]: 'TEST', [C.LAST]: 'New', [C.ROOM]: 'Sparks 3' },
        v: { [X.FIRST_SEEN]: '2026-09-09' }
      };
      season.calendar = [{ Date: '2026-09-09', Type: 'Club night', Quarter: 'Q1' }];
      return App.openSeason(Season.toJson(season), { discardOk: true });
    });
    await empty();
    await page.evaluate(() => App.showTab('attend'));
    await launch.click();
    assert.deepEqual(await values(), ['Sparks 3', '2026-09-09', '2026-10-13', '3']);
    assert.deepEqual(await room.locator('option').allTextContents(), ['Sparks 3']);
    assert.match(await status.textContent(), /Attendance hasn’t been entered/);
    assert.doesNotMatch(await dialog.textContent(), /TEST Alpha|TEST Zulu/);
    await close();
    await empty();
    assert.deepEqual(errors, []);
  });

  await t.done();
})().catch(error => { console.error(error); process.exit(1); });

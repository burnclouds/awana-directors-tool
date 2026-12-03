// Invented TEST roster only.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  await page.evaluate(() => {
    App.season.config.bugButton = true;
    App.syncBugButton();
    App.showTab('roster');
  });
  const capture = async selector => {
    await page.click('#btnBugMode');
    await page.click(selector);
    const code = await page.inputValue('#shareLocationCode');
    await page.click('#shareLocationClose');
    return code;
  };
  const flashed = () => page.locator('.flashflag');
  const clearFlash = () => page.evaluate(() => document.querySelectorAll('.flashflag').forEach(el => el.classList.remove('flashflag')));
  // The open finishes after the tab is ready, so the messages are read after a short wait (a message can come later than the call)
  const openCode = code => page.evaluate(async code => {
    const original = App.flash, messages = [];
    App.flash = message => messages.push(message);
    try { App.openLocation(code); await new Promise(resolve => setTimeout(resolve, 400)); } finally { App.flash = original; }
    return messages;
  }, code);

  await t.test('opens the non-first cell of the second table at an overlapping row position', async () => {
    await page.evaluate(() => {
      const original = App.tabs.stats;
      App.tabs.stats = () => {
        original();
        document.getElementById('statsWrap').innerHTML = '<div data-loc="stats.sections"><table><tr><td>TEST A</td><td>TEST B</td></tr></table><table><tr><td>TEST C</td><td>TEST D</td></tr></table></div>';
      };
      App.showTab('stats');
      App.locationViews.stats = null;
    });
    const selector = '[data-loc="stats.sections"] table:nth-child(2) td:nth-child(2)';
    const code = await capture(selector);
    await openCode(code);
    assert.equal(await flashed().count(), 1);
    assert.equal(await page.locator(selector + '.flashflag').count(), 1);
    await clearFlash();
  });

  let code, rowId, uuid;
  await t.test('captures a nested control and follows its UUID after rows reorder', async () => {
    await page.evaluate(() => App.showTab('roster'));
    const row = page.locator('#rosterWrap tbody tr[data-id]').first();
    rowId = await row.getAttribute('data-id');
    uuid = await page.evaluate(id => App.season.roster.people[id].uuid, rowId);
    const edit = '#rosterWrap tbody tr[data-id]:first-child td button[data-edit]';
    const personText = await row.evaluate(row => [0, 1].map(i => row.cells[i].firstChild.textContent.trim()));
    const controlLabel = (await page.textContent(edit)).trim();
    code = await capture(edit);
    assert.match(code, /^AW2\.[A-Za-z0-9_-]+$/);
    const raw = Buffer.from(code.slice(4), 'base64url').toString('latin1');
    assert.deepStrictEqual(JSON.parse(raw), {
      tab: 'roster', key: 'roster.table', row: { id: uuid }, col: 9, path: [[], [1]], view: {}
    });
    for (const text of [...personText, controlLabel]) {
      assert.ok(text);
      assert.ok(!raw.includes(JSON.stringify(text).slice(1, -1)), 'AW2 payload contains page text');
    }
    const value = await page.evaluate(code => LocationCode.decode(code), code);
    assert.deepEqual(value.row, { id: uuid });
    await page.evaluate(() => {
      const original = App.tabs.roster;
      App.tabs.roster = () => {
        original?.();
        const body = document.querySelector('#rosterWrap tbody');
        body.append(body.firstElementChild);
      };
    });
    await openCode(code);
    assert.equal(await flashed().count(), 1);
    assert.equal(await page.locator('#rosterWrap tbody tr[data-id="' + rowId + '"] td button[data-edit].flashflag').count(), 1);
    await clearFlash();
  });

  const unavailable = ['Opened the screen. This spot is unavailable in this view.'];
  await t.test('the original code is unavailable after its person changes UUID', async () => {
    // The app rebuilds the roster from the roster master on every tab change (syncData -> Model.toRoster), so the UUID is changed in the master (personExtra), the source that is rebuilt from.
    const master = await page.evaluateHandle(() => App.master);
    try {
      const matches = await master.evaluate((master, [id, uuid]) => {
        const replacement = '00000000-0000-4000-8000-000000000001';
        const extra = (master.personExtra = master.personExtra || {});
        if (!extra[id]) extra[id] = {};
        const people = Object.values(App.season.roster.people);
        if (people.some(p => p.uuid === replacement)) throw new Error('Unexpected TEST UUID');
        extra[id].uuid = replacement;
        return master.people.filter(p => (extra[p.x_ClubberID] || {}).uuid === uuid).length;
      }, [rowId, uuid]);
      assert.equal(matches, 0);
      const messages = await openCode(code);
      const highlights = await flashed().evaluateAll(elements => elements.map(el => ({
        tag: el.tagName, id: el.id, edit: el.hasAttribute('data-edit'), rowId: el.closest('tr')?.dataset.id
      })));
      assert.deepStrictEqual({ messages, highlights }, { messages: unavailable, highlights: [] });
    } finally {
      await master.evaluate((master, [id, uuid]) => { if (master.personExtra && master.personExtra[id]) master.personExtra[id].uuid = uuid; }, [rowId, uuid]);
      await master.dispose();
    }
  });

  await t.test('a code independently encoded with an unused UUID is unavailable', async () => {
    const missing = await page.evaluate(code => {
      const id = '00000000-0000-4000-8000-000000000000';
      if (Object.values(App.season.roster.people).some(p => p.uuid === id)) throw new Error('Expected an unused TEST UUID');
      return LocationCode.encode({ ...LocationCode.decode(code), row: { id } });
    }, code);
    const [originalId, missingId] = await page.evaluate(codes => codes.map(c => LocationCode.decode(c).row.id), [code, missing]);
    assert.notStrictEqual(originalId, missingId);
    assert.deepEqual(await openCode(missing), unavailable);
    assert.equal(await flashed().count(), 0);
  });

  await t.test('a broken path is unavailable', async () => {
    const bad = await page.evaluate(code => LocationCode.encode({ ...LocationCode.decode(code), path: [[], [999]] }), code);
    assert.deepEqual(await openCode(bad), unavailable);
    assert.equal(await flashed().count(), 0);
  });

  await t.test('person rows missing from the roster refuse capture', async () => {
    for (const attr of ['data-id', 'data-kid']) {
      await page.evaluate(attr => {
        const row = document.querySelector('#rosterWrap tbody tr[data-id]');
        row.removeAttribute('data-id');
        row.setAttribute(attr, 'TEST missing roster record');
      }, attr);
      await page.click('#btnBugMode');
      await page.click('#rosterWrap tbody tr[' + attr + '="TEST missing roster record"] td button[data-edit]');
      assert.equal(await page.locator('#dlg[open] #shareLocationCode').count(), 0);
      assert.equal(await page.locator('#flash').textContent(), 'This spot cannot be shared');
      await page.evaluate(() => App.showTab('roster'));
    }
  });

  await t.test('two visible anchors are ambiguous and a hidden anchor is unavailable', async () => {
    const value = await page.evaluate(() => {
      App.locationViews.stats = null;
      App.tabs.stats = () => {
        document.getElementById('statsWrap').innerHTML = '<div data-loc="stats.sections">TEST 1</div><div data-loc="stats.sections">TEST 2</div>';
      };
      return LocationCode.encode({ tab: 'stats', key: 'stats.sections' });
    });
    const message = ['Opened the screen. This spot is unavailable in this view.'];
    assert.deepEqual(await openCode(value), message);
    assert.equal(await flashed().count(), 0);
    await page.evaluate(() => {
      App.tabs.stats = () => {
        document.getElementById('statsWrap').innerHTML = '<div data-loc="stats.sections" hidden>TEST hidden</div>';
      };
    });
    assert.deepEqual(await openCode(value), message);
    assert.equal(await flashed().count(), 0);
  });

  await t.test('a pending attendance draft prevents a code from opening another tab', async () => {
    await page.evaluate(() => App.showTab('attend'));
    await page.check('#attHold');
    await page.locator('#attendWrap input[data-m="a"]').first().click();
    const result = await page.evaluate(code => {
      try { App.openLocation(code); } catch (err) { return [App.tab, App.draftPending(), err.message]; }
    }, code);
    assert.equal(result[0], 'attend');
    assert.equal(result[1], true);
    assert.match(result[2], /pending changes/);
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

// N107: an auto-save must not change the undo history or the unsaved count. Eight attendance marks, an auto-save after the fourth,
// then Undo eight times must walk all the way back to the start and leave Undo disabled.
// Usage: NODE_PATH=<dir with playwright> NODE_OPTIONS="--require test/lib/pw-dialog-compat.js" node test/undo-autosave-browser.test.js   (uses ../../test-data)
const assert = require('assert'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const app = path.join(__dirname, '..'), td = path.join(app, '..', 'test-data'), files = fs.readdirSync(td);
const DATA = path.join(td, files.find(f => /TEST.*\.json$/.test(f)));
let passed = 0, failed = 0;
async function test(name, fn) { try { await fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
(async () => {
  const browser = await chromium.launch(), url = 'file://' + path.join(app, 'index.html');
  const open = async (options, mockDrive) => {
    const ctx = await browser.newContext({ acceptDownloads: true, ...options }), p = await ctx.newPage();
    p.on('dialog', d => d.accept());
    if (mockDrive) await p.addInitScript(() => {
      const client = {
        configured: () => true, unreadableWarnings: () => [], connected: () => true,
        revisions: async () => [{ keepForever: true, modifiedTime: new Date().toISOString() }],
        readContent: async () => window.testDrive.remote,
        async updateMerged(id, name, makeBody) {
          const body = await makeBody(window.testDrive.remote ? 'R2' : 'R1');
          if (window.testDrive.pause) await new Promise(resolve => { window.testDrive.finish = resolve; });
          return { name, headRevisionId: 'R3', savedBody: window.testDrive.confirm ? body + '\n' : body };
        }
      };
      window.testDrive = {};
      Object.defineProperty(window, 'Drive', { get: () => ({ create: () => client }), set() {} });
    });
    await p.goto(url);
    await p.setInputFiles('#splashFiles', [DATA]);
    await p.waitForFunction(() => /\d+ active/.test(document.getElementById('status').textContent));
    return { p, ctx };
  };
  const openDrive = async () => {
    const { p, ctx } = await open({}, true);
    const ids = await p.evaluate(() => {
      App.driveHandoff.set({ save: true, cur: { id: 'TEST-file', name: 'TEST-file.json', rev: 'R1' } });
      App.showTab('todo');
      window.testDrive.base = Season.toJson(App.season);
      return App.master.people.filter(Model.isClubber).slice(0, 3).map(person => person[Model.X.ID]);
    });
    return { p, ctx, ids };
  };
  const date = '2026-10-27';
  const mark = (p, id, key) => p.evaluate(([date, id, key]) => {
    Season.setMark(App.season, date, id, key, 1); App.touch();
  }, [date, id, key]);
  const night = p => p.evaluate(date => App.season.attendance[date], date);
  const saveDrive = async p => assert(await p.evaluate(() => App.saveNow({ auto: true })), 'Drive saved');
  await test('eight marks, an auto-save in the middle, then eight Undos return to the start', async () => {
    const { p, ctx } = await open();
    const start = await p.evaluate(() => JSON.stringify(App.season.attendance));
    const mark = (i) => p.evaluate(i => {
      const ids = Object.keys(App.season.roster.people);
      Season.setMark(App.season, '2026-10-28', ids[i], 'h', 1); App.commitScope(() => App.changed());
    }, i);
    for (let i = 0; i < 4; i++) await mark(i);
    await p.waitForTimeout(150);
    assert.strictEqual(await p.evaluate(() => App.unsavedCount()), 4, 'four unsaved edits before the auto-save');
    await p.evaluate(() => { App.download = () => Promise.resolve(true); App.saveNow({ auto: true }); });
    await p.waitForTimeout(300);
    assert.strictEqual(await p.evaluate(() => App.unsavedCount()), 0, 'the auto-save clears the count');
    for (let i = 4; i < 8; i++) await mark(i);
    await p.waitForTimeout(150);
    assert.strictEqual(await p.evaluate(() => App.unsavedCount()), 4, 'four new unsaved edits after the save');
    for (let k = 0; k < 8; k++) { assert.strictEqual(await p.locator('#btnUndo').isDisabled(), false, 'Undo is still on at step ' + (k + 1)); await p.click('#btnUndo'); await p.waitForTimeout(80); }
    assert.strictEqual(await p.evaluate(() => JSON.stringify(App.season.attendance)), start, 'the attendance marks are back to the start');
    assert.strictEqual(await p.locator('#btnUndo').isDisabled(), true, 'nothing left to undo');
    await ctx.close();
  });
  await test('an identical confirmed Drive refresh keeps both stacks and an ordinary open clears them', async () => {
    const { p, ctx, ids: [child] } = await openDrive();
    await mark(p, child, 'a');
    await mark(p, child, 'h');
    await p.click('#btnUndo');
    await p.evaluate(() => {
      window.testDrive.confirm = true;
      window.testDrive.before = App.season;
    });
    await saveDrive(p);
    assert(await p.evaluate(() => App.season !== window.testDrive.before), 'the saved file was reopened');
    assert.deepStrictEqual(await night(p), { [child]: { a: 1 } });
    assert(!(await p.getByText(/history was shortened/).isVisible()));
    await p.click('#btnUndo');
    assert.equal(await night(p), undefined);
    await p.click('#btnRedo');
    assert.deepStrictEqual(await night(p), { [child]: { a: 1 } });
    await p.click('#btnRedo');
    assert.deepStrictEqual(await night(p), { [child]: { a: 1, h: 1 } });
    await p.click('#btnUndo');
    await p.evaluate(() => App.openSeason(window.testDrive.base, { discardOk: true }));
    for (const button of ['#btnUndo', '#btnUndoList', '#btnRedo']) assert(await p.locator(button).isDisabled());
    assert.equal(await night(p), undefined);
    await ctx.close();
  });
  await test('Drive adds a sibling on a new night and Undo jumps only across safe steps', async () => {
    const { p, ctx, ids: [child, remote] } = await openDrive();
    const original = { [child]: { a: 1 }, [remote]: { p: 1 } };
    await mark(p, child, 'a');
    await mark(p, child, 'h');
    await mark(p, child, 'x');
    await p.evaluate(([date, remote]) => {
      const other = Season.fromJson(window.testDrive.base);
      Season.setMark(other, date, remote, 'p', 1);
      window.testDrive.remote = Season.toJson(other);
    }, [date, remote]);
    await saveDrive(p);
    assert.match(await p.locator('#flash').innerText(), /history was shortened/);
    assert.deepStrictEqual(await night(p), { ...original, [child]: { a: 1, h: 1, x: 1 } });
    await p.click('#btnUndoList');
    const choices = p.locator('#undoMenu').getByRole('menuitem');
    assert.equal(await choices.count(), 2, 'only the two newer, safe steps remain');
    await choices.nth(1).click();
    assert.deepStrictEqual(await night(p), original);
    assert(await p.locator('#btnUndo').isDisabled());
    await p.click('#btnRedo');
    assert.deepStrictEqual(await night(p), { ...original, [child]: { a: 1, h: 1 } });
    await p.click('#btnRedo');
    await p.click('#btnUndo');
    assert.deepStrictEqual(await night(p), { ...original, [child]: { a: 1, h: 1 } });
    await ctx.close();
  });
  await test('a same-field conflict keeps the Drive value and shortens Undo and Redo separately', async () => {
    const { p, ctx, ids: [child] } = await openDrive();
    const setTitle = title => p.evaluate(title => { App.season.config.clubTitle = title; App.touch(); }, title);
    await mark(p, child, 'a');
    await setTitle('TEST local');
    await mark(p, child, 'h');
    await mark(p, child, 'p');
    await setTitle('TEST future');
    await mark(p, child, 'x');
    for (let i = 0; i < 3; i++) await p.click('#btnUndo');
    await p.evaluate(() => {
      const other = Season.fromJson(window.testDrive.base);
      other.config.clubTitle = 'TEST Drive';
      window.testDrive.remote = Season.toJson(other);
      document.addEventListener('app-ask', e => { window.testDrive.notice = e.detail.message; }, { once: true });
    });
    await saveDrive(p);
    const notice = await p.evaluate(() => window.testDrive.notice);
    assert.match(notice, /1 of your changes clashed/);
    assert.match(notice, /history was shortened/);
    await p.locator('#ask').waitFor({ state: 'hidden' });
    await p.click('#btnRedo');
    assert(await p.locator('#btnRedo').isDisabled());
    assert.deepStrictEqual(await night(p), { [child]: { a: 1, h: 1, p: 1 } });
    await p.click('#btnUndoList');
    const choices = p.locator('#undoMenu').getByRole('menuitem');
    assert.equal(await choices.count(), 2, 'the redone step and the one retained Undo step');
    await choices.nth(1).click();
    assert(await p.locator('#btnUndo').isDisabled());
    assert.deepStrictEqual(await night(p), { [child]: { a: 1 } });
    assert.equal(await p.evaluate(() => App.season.config.clubTitle), 'TEST Drive');
    await ctx.close();
  });
  await test('an edit made during a merged Drive upload survives with its Undo step', async () => {
    const { p, ctx, ids: [child, remote] } = await openDrive();
    await mark(p, child, 'a');
    await p.evaluate(([date, remote]) => {
      const other = Season.fromJson(window.testDrive.base);
      Season.setMark(other, date, remote, 'p', 1);
      window.testDrive.remote = Season.toJson(other);
      window.testDrive.pause = true;
      window.testDrive.saving = App.saveNow({ auto: true });
    }, [date, remote]);
    await p.waitForFunction(() => window.testDrive.finish);
    await mark(p, child, 'h');
    assert(await p.evaluate(() => { window.testDrive.finish(); return window.testDrive.saving; }));
    assert.match(await p.locator('#flash').innerText(), /changed something while it was saving/);
    assert.equal(await p.evaluate(() => App.unsavedCount()), 1);
    assert.deepStrictEqual(await night(p), { [child]: { a: 1, h: 1 } });
    await p.click('#btnUndo');
    assert.deepStrictEqual(await night(p), { [child]: { a: 1 } });
    await p.click('#btnUndo');
    assert.equal(await night(p), undefined);
    await ctx.close();
  });
  await test('the phone Undo menu shows ten newest-first steps and Redo restores a three-step jump', async () => {
    const { p, ctx } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const attendance = () => p.evaluate(() => App.season.attendance);
    const states = [], names = [];
    for (let i = 0; i < 12; i++) {
      names.push(await p.evaluate(i => {
        const person = App.master.people[i];
        Season.setMark(App.season, '2026-10-27', person[Model.X.ID], 'h', 1);
        App.commitScope(() => App.changed());
        return Model.fullName(person);
      }, i));
      states.push(await attendance());
    }
    const menu = p.locator('#undoMenu'), choices = menu.getByRole('menuitem');
    await p.click('#btnUndoList');
    const labels = await choices.allTextContents();
    assert.equal(labels.length, 10, 'ten steps listed');
    names.slice(-10).reverse().forEach((name, i) => {
      assert(labels[i].startsWith((i + 1) + '. ' + name + ' · Handbook'), labels[i]);
    });
    const boxes = [await menu.boundingBox(), ...await Promise.all(
      (await choices.all()).map(choice => choice.boundingBox())
    )];
    boxes.forEach(box => assert(box && box.x >= 0 && box.x + box.width <= 390 &&
      box.y >= 0 && box.y + box.height <= 844, JSON.stringify(box)));

    await p.keyboard.press('Escape');
    assert(!(await menu.isVisible()), 'Escape closes the list');
    assert.equal(await p.locator('#btnUndoList').getAttribute('aria-expanded'), 'false');
    assert.deepStrictEqual(await attendance(), states[11], 'Escape leaves attendance unchanged');

    await p.click('#btnUndoList');
    await choices.nth(2).click();
    assert.deepStrictEqual(await attendance(), states[8], 'the data is the state after nine marks');
    assert(!(await menu.isVisible()), 'the list closes after a pick');
    for (let i = 9; i < 12; i++) {
      await p.click('#btnOverflow');
      await p.locator('#overflowMenu [data-ov="redo"]').click();
      assert.deepStrictEqual(await attendance(), states[i], 'Redo restores mark ' + (i + 1));
    }
    assert(await p.locator('#btnRedo').isDisabled(), 'nothing left to redo');
    await ctx.close();
  });
  console.log(passed + ' passed, ' + failed + ' failed');
  await browser.close();
  process.exit(failed ? 1 : 0);
})();

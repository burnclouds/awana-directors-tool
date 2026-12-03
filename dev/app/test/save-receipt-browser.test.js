// Run in a normal terminal with Playwright available. All data is invented.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const Season = require('../season.js');
const { fingerprint, MAX_BYTES } = require('../save-receipt.js');
const app = path.join(__dirname, '..');
const fixtures = path.join(app, '..', 'test-data');
const fixture = path.join(fixtures, fs.readdirSync(fixtures).find(name => /TEST.*\.json$/.test(name)));
const url = pathToFileURL(path.join(app, 'index.html')).href;
const pickName = 'TEST-private-picked-copy.json';
let passed = 0, failed = 0;

async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (err) { failed++; console.log('  FAIL ' + name + '\n       ' + String(err.message).split('\n')[0]); }
}

// The receipt is hidden by default: its text is read from the panel, which opens from the check-mark icon beside Save (N-receipt).
const openReceipt = async page => { if (await page.locator('#saveReceipt').isHidden()) await page.click('#saveReceiptBtn'); };
const receipt = async page => { await openReceipt(page); return page.locator('#saveReceiptText').textContent(); };
const pending = page => page.evaluate(() => [App.dirty(), App.unsavedCount()]);
const edit = (page, label) => page.evaluate(value => {
  App.showTab('todo');
  App.season.config.clubTitle = value;
  App.commitScope(() => App.changed());
}, label);
const uiSave = async page => {
  await page.click('#btnSeasonSave');
  if (await page.evaluate(() => App.testFiles().length > 0)) await page.click('#btnSeasonSave');
};
const download = async (page, click = () => uiSave(page)) => {
  const [item] = await Promise.all([page.waitForEvent('download'), click()]);
  const chunks = [];
  for await (const chunk of await item.createReadStream()) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
};
const pick = async (page, contents) => {
  await openReceipt(page);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#checkSavedCopy')]);
  await chooser.setFiles({ name: pickName, mimeType: 'application/json', buffer: Buffer.from(contents) });
  await page.locator('#checkSavedCopy').waitFor({ state: 'hidden' });
};

async function main() {
  const browser = await chromium.launch();
  const withPage = async (fn, options = {}) => {
    const { generated, web, ...viewport } = options;
    const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', ...viewport });
    try {
      const page = await context.newPage();
      if (web) {
        const startup = page.waitForResponse(response => response.url().includes('/index.html?_='));
        await page.route('http://localhost/**', route => {
          const local = path.join(app, path.basename(new URL(route.request().url()).pathname));
          return fs.existsSync(local) ? route.fulfill({ path: local }) : route.fulfill({ status: 404, body: '' });
        });
        await page.goto('http://localhost/index.html');
        await (await startup).finished();
      } else await page.goto(url);
      if (generated) {
        await page.click('#splashSkip');
        await page.evaluate(() => {
          const s = Season.blank('2026-27');
          s.roster.people.test = { pc: { [Model.C.FIRST]: 'TEST', [Model.C.LAST]: 'Invented' }, v: {} };
          App.openSeason(Season.toJson(s));
        });
      } else {
        await page.setInputFiles('#splashFiles', fixture);
        await page.waitForFunction(() => App.season && document.getElementById('splash').hidden);
      }
      await fn(page);
    } finally { await context.close(); }
  };
  const variants = [
    ['match', (body, expected) => body, /same count/i, false],
    ['fewer changes', (body, expected) => JSON.stringify({ ...JSON.parse(body), history: [{ changes: Array(expected.changes - 1).fill({}) }] }), /1 fewer/, true],
    ['more changes', (body, expected) => JSON.stringify({ ...JSON.parse(body), history: [{ changes: Array(expected.changes + 2).fill({}) }] }), /2 more/, true],
    ['other year', body => JSON.stringify({ ...JSON.parse(body), year: '1900-01' }), /1900-01.*save was for/, true],
    ['zero changes', body => JSON.stringify({ ...JSON.parse(body), history: [] }), /no recorded changes/, true],
    ['empty file', () => '', /could not be read/, true]
  ];
  try {
    for (const [name, variant, pattern, failedCheck] of variants) {
      await test('real Save and saved-copy check: ' + name, () => withPage(async page => {
        await edit(page, 'TEST snapshot');
        const snapshot = await page.evaluate(() => App.snapshotJson());
        const saved = await download(page);
        assert.equal(saved, snapshot);
        const expected = fingerprint(saved);
        assert.match(await receipt(page), /Download started \d\d:\d\d.*0 unsaved/);
        await edit(page, 'TEST pending edit');
        assert.match(await receipt(page), /1 unsaved/);
        await pick(page, variant(saved, expected));
        assert.match(await receipt(page), pattern);
        assert.deepEqual(await pending(page), [true, 1]);
        assert.equal(await page.locator('#downloadSavedAgain').isVisible(), failedCheck);
      }));
    }

    await test('Download again includes edits made after the receipt and preserves the unsaved-edits count', () => withPage(async page => {
      await edit(page, 'TEST original save');
      const saved = await download(page);
      assert.match(await receipt(page), /Download started.*0 unsaved/);
      await pick(page, '');
      assert.match(await receipt(page), /could not be read/);
      const title = 'TEST edit after receipt';
      await edit(page, title);
      const before = await pending(page);
      assert.deepEqual(before, [true, 1]);
      const fresh = await page.evaluate(() => App.snapshotJson());
      const copy = await download(page, () => page.click('#downloadSavedAgain'));
      assert.equal(copy, fresh);
      assert.equal(JSON.parse(copy).config.clubTitle, title);
      assert.equal(await page.evaluate(() => App.unsavedCount()), before[1]);
      assert.equal(await page.evaluate(() => App.dirty()), before[0]);
      assert.equal(JSON.parse(saved).config.clubTitle, 'TEST original save');
    }));

    await test('blank save and blank pick give a distinct result', () => withPage(async page => {
      await page.evaluate(() => { window.showSaveFilePicker = undefined; });
      const saved = await download(page);
      assert.equal(fingerprint(saved).changes, 0);
      await pick(page, saved);
      assert.match(await receipt(page), /zero changes cannot be told apart/);
    }, { generated: true }));

    await test('the check stores, sends and logs nothing on match, Readable and unreadable picks', () => withPage(async page => {
      await edit(page, 'TEST snapshot');
      const saved = await download(page);
      const marked = JSON.parse(saved);
      marked.roster.people.test = { pc: { First: 'TEST picked-only roster text' } };
      const readable = await page.evaluate(() => {
        const copy = Season.readableCopy(App.season);
        copy.extra = 'TEST picked-only roster text';
        return JSON.stringify(copy);
      });
      for (const [value, verdict] of [
        [JSON.stringify(marked), /same count/i],
        [readable, /Readable copy/],
        ['TEST picked-only roster text', /could not be read/]
      ]) {
        const records = () => page.evaluate(async () => ({
          local: Object.keys(localStorage), session: Object.keys(sessionStorage),
          indexed: (await indexedDB.databases()).map(item => item.name), cache: await caches.keys(),
          opened: App.opened.length, json: Season.toJson(App.season)
        }));
        const before = await records();
        const seen = [];
        const observe = () => seen.push(true);
        for (const kind of ['request', 'console', 'pageerror']) page.on(kind, observe);
        await page.evaluate(() => {
          window.__checkCalls = 0;
          for (const [host, key] of [[window, 'fetch'], [XMLHttpRequest.prototype, 'open'], [navigator, 'sendBeacon'],
            [Storage.prototype, 'setItem'], [URL, 'createObjectURL']]) {
            const original = host[key];
            host[key] = function (...args) { window.__checkCalls++; return original.apply(this, args); };
          }
        });
        try {
          await pick(page, value);
          assert.match(await receipt(page), verdict);
          assert.deepEqual(await records(), before);
          assert.equal(seen.length, 0);
          assert.deepEqual(await page.evaluate(() => [
            window.__checkCalls, App.saveReceipt._held(), document.getElementById('fileCheckSaved').value
          ]), [0, false, '']);
          const body = await page.locator('body').innerText();
          assert(!body.includes(pickName) && !body.includes('TEST picked-only roster text'));
        } finally {
          for (const kind of ['request', 'console', 'pageerror']) page.off(kind, observe);
        }
        await download(page);
      }
    }, { web: true }));

    await test('oversize skips File.text and a read exception gives a generic result', () => withPage(async page => {
      await download(page);
      await page.evaluate(() => {
        File.prototype.text = async () => { window.__didRead = true; throw new Error('TEST private detail'); };
      });
      await pick(page, Buffer.alloc(MAX_BYTES + 1));
      assert.match(await receipt(page), /exceeds 25 MB/);
      assert.equal(await page.evaluate(() => !!window.__didRead), false);
      await download(page);
      await pick(page, 'TEST');
      assert.match(await receipt(page), /could not be read/);
      assert.equal(await page.evaluate(() => !!window.__didRead), true);
      assert(!/private detail/.test(await receipt(page)));
    }));

    await test('keyboard picker cancellation preserves focus, receipt and edits. Esc and × dismiss it', () => withPage(async page => {
      await download(page);
      await edit(page, 'TEST pending');
      const before = await receipt(page);
      const check = page.locator('#checkSavedCopy');
      await check.focus();
      await page.evaluate(() => {
        document.getElementById('fileCheckSaved').click = function () { this.dispatchEvent(new Event('cancel')); };
      });
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'checkSavedCopy');
      assert.equal(await receipt(page), before);
      assert.deepEqual(await pending(page), [true, 1]);
      await page.keyboard.press('Escape');
      assert(!(await page.locator('#saveReceipt').isVisible()));
      assert((await page.evaluate(() => App.liveTip.fileInfo())).includes(before));
      await download(page);
      await openReceipt(page);
      await page.click('#closeSaveReceipt');
      assert(!(await page.locator('#saveReceipt').isVisible()));
    }));

    await test('phone receipt has at most two rows and 44 px buttons', () => withPage(async page => {
      await download(page);
      await openReceipt(page);
      const size = await page.locator('#saveReceipt').evaluate(strip => {
        const message = strip.querySelector('[role="status"]');
        const style = getComputedStyle(strip);
        const lineHeight = parseFloat(getComputedStyle(message).lineHeight);
        const actions = [...strip.querySelectorAll('button:not([hidden])')];
        const actionMinHeight = Math.max(...actions.map(button => parseFloat(getComputedStyle(button).minHeight)));
        const verticalSpace = ['rowGap', 'paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']
          .reduce((total, property) => total + parseFloat(style[property]), 0);
        return {
          width: document.documentElement.scrollWidth, textHeight: message.getBoundingClientRect().height,
          lineHeight, rowsHeight: strip.getBoundingClientRect().height,
          headerControls: [...document.querySelectorAll('.actions button')]
            .filter(button => button.getClientRects().length)
            .map(button => ({ id: button.id, right: button.getBoundingClientRect().right })),
          oldLimit: lineHeight + 54, twoRowLimit: lineHeight + actionMinHeight + verticalSpace,
          buttons: actions.map(button => button.getBoundingClientRect().toJSON())
        };
      });
      const rightmost = size.headerControls.reduce((a, b) => a.right >= b.right ? a : b);
      assert(size.width <= 390 && rightmost.right <= 390,
        `390px viewport: document is ${size.width}px wide and #${rightmost.id} ends at x=${rightmost.right}`);
      assert(size.textHeight <= size.lineHeight + 1);
      assert(size.rowsHeight <= size.twoRowLimit,
        `390px viewport: receipt is ${size.rowsHeight}px tall (computed limit ${size.twoRowLimit}px, old limit ${size.oldLimit}px)`);
      assert(size.buttons.length > 0, 'receipt actions are visible');
      assert(Math.max(...size.buttons.map(button => button.top)) < Math.min(...size.buttons.map(button => button.bottom)),
        'receipt actions occupy one row');
      assert(size.buttons.every(button => button.height >= 44 && button.width >= 44 && button.right <= 390));
    }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }));

    await test('Save as cancellation, failed close fallback, confirmed close and 60-second fold', () => withPage(async page => {
      await edit(page, 'TEST changed');
      await page.evaluate(() => {
        window.showSaveFilePicker = async () => { throw new DOMException('', 'AbortError'); };
      });
      await uiSave(page);
      await openReceipt(page);
      await page.waitForFunction(() => /Save as was cancelled/.test(document.getElementById('saveReceiptText').textContent));
      assert.deepEqual(await pending(page), [true, 1]);
      assert(!(await page.locator('#checkSavedCopy').isVisible()));
      await page.evaluate(() => {
        window.showSaveFilePicker = async () => ({
          createWritable: async () => ({ write: async () => {}, close: async () => { throw new DOMException('', 'AbortError'); } })
        });
      });
      assert.equal(await download(page), await page.evaluate(() => App.snapshotJson()));
      assert.match(await receipt(page), /Could not write.*Download started/);
      assert(await page.locator('#checkSavedCopy').isVisible());
      await page.evaluate(() => {
        const schedule = window.setTimeout;
        window.setTimeout = (fn, delay, ...args) => {
          if (delay === 60000) { window.__fold = fn; return 0; }
          return schedule(fn, delay, ...args);
        };
        window.showSaveFilePicker = async () => ({
          createWritable: async () => ({ write: async () => {}, close: async () => {} })
        });
      });
      await uiSave(page);
      await page.waitForFunction(() => !!window.__fold);
      const first = await receipt(page);
      assert.match(first, /Saved to the file you chose/);
      assert(!(await page.locator('#checkSavedCopy').isVisible()));
      await page.evaluate(() => window.__fold());
      assert(!(await page.locator('#saveReceipt').isVisible()));
      assert((await page.evaluate(() => App.liveTip.fileInfo())).includes(first));
    }, { generated: true }));

    await test('opening a file invalidates a pending read and pending save', () => withPage(async page => {
      const saved = await download(page);
      await page.evaluate(() => {
        File.prototype.text = () => new Promise(resolve => { window.__finishRead = resolve; });
      });
      await openReceipt(page);
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('#checkSavedCopy')]);
      await chooser.setFiles({ name: pickName, mimeType: 'application/json', buffer: Buffer.from(saved) });
      await page.waitForFunction(() => App.saveReceipt._held());
      await page.evaluate(text => {
        const data = Season.fromJson(text);
        data.year = '2027-28';
        App.openSeason(Season.toJson(data));
        window.__finishRead(text);
      }, saved);
      await page.waitForFunction(() => !App.saveReceipt._held());
      assert(!(await page.locator('#saveReceipt').isVisible()));
      assert(!/Download started/.test(await page.evaluate(() => App.liveTip.fileInfo())));
      await page.evaluate(async text => {
        App.download = (name, body, type, opts) => new Promise(resolve => {
          window.__finishSave = () => { opts.note.dest = 'download'; resolve(true); };
        });
        const saving = App.saveNow();
        App.openSeason(text);
        window.__finishSave();
        await saving;
      }, saved);
      assert(!(await page.locator('#saveReceipt').isVisible()));
    }));
    await test('older save completion cannot replace the receipt from a newer attempt', () => withPage(async page => {
      await page.evaluate(async () => {
        const completions = [];
        App.download = (name, text, type, opts) => new Promise(resolve => {
          completions.push(dest => { opts.note.dest = dest; resolve(true); });
        });
        const older = App.saveNow(), newer = App.saveNow();
        completions[1]('download');
        await newer;
        completions[0]('handle');
        await older;
      });
      assert.match(await receipt(page), /Download started/);
      assert(await page.locator('#checkSavedCopy').isVisible());
    }));

  } finally { await browser.close(); }
}

main().then(() => {
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
}).catch(err => { console.error(err.message.split('\n')[0]); process.exitCode = 1; });

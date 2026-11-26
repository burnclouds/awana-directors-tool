// Exercise App.download with the live channel source and fake browser write handles.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs/promises');
const path = require('node:path');

async function loadScript(context, name, playtest) {
  const source = await fs.readFile(path.join(__dirname, '..', name), 'utf8');
  const channelSource = playtest
    ? source.replace(/\/\* PLAYTEST: (.*?) \*\//g, '$1')
    : source.replace(/^ *\/\/ BEGIN PLAYTEST\n[^]*?^ *\/\/ END PLAYTEST\n/gm, '').replace(/ \/\* PLAYTEST: .*? \*\//g, '');
  vm.runInContext(channelSource, context, { filename: name });
}

function appContext(storage, playtest) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id, hidden: true, options: [], listeners: {},
        addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
        setAttribute() {}, querySelectorAll: () => [], replaceChildren() {}, appendChild() {},
        classList: { add() {}, remove() {}, toggle() {} }, style: { setProperty() {} }
      });
    }
    return elements.get(id);
  }
  const context = vm.createContext({
    localStorage: storage,
    Model: require('../model.js'),
    Calendar: require('../calendar.js'),
    Reports: { esc: String, LIST: [], bundlesOf: () => [] },
    navigator: {},
    document: {
      getElementById: element, querySelector: element, querySelectorAll: () => [], createElement: () => ({ replaceChildren() {}, appendChild() {} }),
      documentElement: element('html'), body: { children: [] }, addEventListener() {}
    },
    MutationObserver: class { observe() {} },
    Element: class {},
    addEventListener() {}, setTimeout() {}, clearTimeout() {}, cancelAnimationFrame() {}, requestAnimationFrame() {}
  });
  if (playtest) context.Playtest = require('../playtest/playtest.js');
  context.window = context;
  return context;
}

const abort = () => Object.assign(new Error('invented abort'), { name: 'AbortError' });
const body = require('../season.js').toJson(require('../season.js').blank('2026-27'));
let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (err) { failed++; console.log('  FAIL ' + name + '\n       ' + err.message.split('\n')[0]); }
}

async function setup() {
  const browser = appContext({ removeItem() {} }, false);
  const downloads = [];
  let blob;
  browser.Blob = Blob;
  browser.URL = { createObjectURL(value) { blob = value; return 'blob:test'; } };
  browser.document.body.appendChild = () => {};
  await loadScript(browser, 'app.js', false);
  browser.document.createElement = () => ({ click() { downloads.push(blob); }, remove() {} });
  return { browser, downloads, save: note => browser.App.download('TEST.json', body, 'application/json', { single: true, note }) };
}

(async () => {
  await test('Save as cancellation writes and downloads nothing', async () => {
    const { browser, downloads, save } = await setup();
    browser.showSaveFilePicker = async () => { throw abort(); };
    const note = {};
    assert.equal(await save(note), false);
    assert.deepEqual(note, { dest: 'handle', cancelled: true });
    assert.equal(downloads.length, 0);
  });

  await test('a handle save is confirmed after the writable closes with the original bytes', async () => {
    const { browser, downloads, save } = await setup();
    const note = {};
    let written;
    browser.showSaveFilePicker = async () => ({
      createWritable: async () => ({
        write: async blob => { written = await blob.text(); },
        close: async () => assert.deepEqual(note, {})
      })
    });
    assert.equal(await save(note), true);
    assert.equal(written, body);
    assert.deepEqual(note, { dest: 'handle' });
    assert.equal(downloads.length, 0);
  });

  for (const stage of ['createWritable', 'write', 'close']) {
    await test(stage + ' rejection downloads the original bytes once, even for AbortError', async () => {
      const { browser, downloads, save } = await setup();
      const reject = async () => { throw abort(); };
      browser.showSaveFilePicker = async () => ({
        createWritable: stage === 'createWritable' ? reject : async () => ({
          write: stage === 'write' ? reject : async () => {},
          close: stage === 'close' ? reject : async () => {}
        })
      });
      const note = {};
      assert.equal(await save(note), true);
      assert.deepEqual(note, { dest: 'download', fellBack: 'handle' });
      assert.equal(browser.App.localHandle, null);
      assert.equal(downloads.length, 1);
      assert.equal(await downloads[0].text(), body);
    });
  }
  console.log(passed + ' passed, ' + failed + ' failed');
  process.exitCode = failed ? 1 : 0;
})();

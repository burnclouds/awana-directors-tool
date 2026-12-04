const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const util = require('node:util');
const vm = require('node:vm');
const Model = require('../model.js');
const Season = require('../season.js');

const correctDate = '2026-09-09';
const badDate = '2026-9-9';
const appSeasonPath = require.resolve('../app-season.js');
const appSeasonCode = fs.readFileSync(appSeasonPath, 'utf8');

function seasonText(date) {
  const season = Season.blank('2026-27');
  season.roster.people.k1 = { v: {} };
  if (date) season.attendance = { [date]: { k1: { a: 1 } } };
  return Season.toJson(season);
}

function setup() {
  const controls = {
    'input[type=radio]:checked': { value: 'fix' },
    'input[type=date]': { value: correctDate },
    '[data-clash]': {},
    'select[data-pref]': { value: 'existing' }
  };
  const row = { dataset: { i: '0' }, querySelector: selector => controls[selector] };
  let dialogOpens = 0;
  const dialog = Object.assign(new EventTarget(), {
    open: false,
    querySelectorAll: selector => selector === 'tr[data-i]' ? [row] : [],
    showModal() {
      this.open = true;
      dialogOpens++;
    },
    close() {
      this.open = false;
      // The dialog closes now, and its close listeners run after the click handler.
      setImmediate(() => this.dispatchEvent(new Event('close')));
    }
  });
  const elements = new Map([['dlg', dialog]]);
  function getElementById(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        addEventListener() {}, setAttribute() {}, removeAttribute() {},
        textContent: '', classList: { toggle() {} }
      });
    }
    return elements.get(id);
  }

  const App = {
    esc: String, tabs: {}, places: {}, locationViews: {}, onRefresh: [],
    pendingReapply: null,
    view: () => 'roster',
    saveReceipt: { clear() {}, update() {} },
    ask: {
      confirm() { assert.fail('Unexpected discard prompt'); },
      alert(message) { assert.fail('Unexpected alert: ' + message); }
    },
    loadData(season) {
      this.calendar = season.calendar;
      this.rotation = season.rotation;
    },
    refresh() {}, updateStatus() {}
  };
  const context = {
    App, Model, Season,
    document: {
      getElementById, addEventListener() {}, querySelectorAll: () => [],
      body: { classList: { toggle() {} } }
    },
    addEventListener() {}, setInterval() {}
  };
  context.window = context;
  vm.runInNewContext(appSeasonCode, context, { filename: appSeasonPath });
  return { App, dialogOpens: () => dialogOpens, clickFix: () => getElementById('dfGo').onclick() };
}

test('repair returns a pending Promise and installs the correction', async () => {
  const { App, dialogOpens, clickFix } = setup();
  App.openSeason(seasonText(), { refresh: true });
  const priorSeason = App.season, priorSource = App.seasonSource;
  const text = seasonText(badDate);
  const result = App.openSeason(text, { refresh: true });
  assert.equal(util.types.isPromise(result), true);
  assert.equal(dialogOpens(), 1);
  assert.equal(App.season, priorSeason);
  assert.equal(App.seasonSource, priorSource);

  let settled = false;
  const markSettled = () => { settled = true; };
  result.then(markSettled, markSettled);
  await new Promise(setImmediate);
  assert.equal(settled, false);

  clickFix();
  await new Promise(setImmediate);
  assert.equal(await result, true);
  assert.equal(App.season.attendance[correctDate].k1.a, 1);
  assert.equal(Object.hasOwn(App.season.attendance, badDate), false);
  assert.equal(Season.badDates(App.season).length, 0);
  assert.equal(App.seasonSource.season, App.season);
  assert.equal(App.seasonSource.text, text);
  assert.equal(App.dirty(), true);
  assert.equal(App.season.history.at(-1).label, 'Date fixes: 1 corrected');
});

test('valid dates return literal true synchronously', () => {
  const { App, dialogOpens } = setup();
  const text = seasonText(correctDate);
  const result = App.openSeason(text, { refresh: true });
  assert.equal(result, true);
  assert.equal(dialogOpens(), 0);
  assert.equal(App.season.attendance[correctDate].k1.a, 1);
  assert.equal(App.seasonSource.season, App.season);
  assert.equal(App.seasonSource.text, text);
  assert.equal(App.dirty(), false);
  assert.equal(App.season.history.length, 0);
});

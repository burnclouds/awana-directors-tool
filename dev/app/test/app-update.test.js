// Compare the versions returned by the update check against the running app version.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../app-update.js'), 'utf8');
const versionMeta = version => ({
  querySelector: selector => selector === 'meta[name="app-version"]' ? { content: version } : null,
});

for (const [offered, running, newer] of [
  ['1.51.29d', '1.51.29-playtest.4', true],
  ['1.51.29-playtest.4', '1.51.29d', false],
  ['1.51.29e', '1.51.29d', true],
  ['1.51.29d', '1.51.29a', true],
  ['1.51.29-playtest.99', '1.51.30a', false],
  ['1.51.30-playtest.1', '1.51.29e', true],
  ['1.51.29-playtest.10', '1.51.29-playtest.9', true],
  ['1.51.29a', '1.51.29', true],
  ['1.51.29d', '1.51.29d', false],
]) {
  test('update check from ' + running + ' to ' + offered + (newer ? ' offers the update' : ' stays quiet'), async () => {
    const App = {};
    const bar = {};
    vm.runInNewContext(source, {
      window: { App, addEventListener() {} },
      document: {
        ...versionMeta(running),
        getElementById: id => id === 'optionsWrap' ? null : id === 'updateBar' ? bar : { addEventListener() {} },
      },
      location: { protocol: 'https:', href: 'https://example.invalid/index.html' },
      setTimeout() {},
      clearTimeout() {},
      fetch: async () => ({ ok: true, headers: new Map(), text: async () => offered }),
      DOMParser: class { parseFromString(version) { return versionMeta(version); } },
    });
    await App.updates.check();
    assert.equal(App.updates.state().error, '');
    assert.equal(App.updates.state().found?.version, newer ? offered : undefined);
    assert.equal(bar.hidden, !newer);
  });
}

const assert = require('node:assert/strict'), test = require('node:test');
const { spawnSync } = require('node:child_process'), path = require('node:path');
const { build, check } = require('../../tools/generate-location-registry.js');
const html = '<main><section id="tab-roster"><div id="Z"></div></section><section id="tab-stats"></section><section id="tab-reports"></section></main>';
const sources = js => ({ 'index.html': html, 'app-stats.js': js });

test('extracts ordered static and rendered anchors and excludes computed IDs', () => {
  const files = sources('const html = \'<div id="skip-\' + x + \'"></div><div id="A" data-loc="stats.table"></div>\';');
  const registry = build(files);
  assert.deepEqual(registry, { reports: { 'tab-reports': 'id' }, roster: { Z: 'id', 'tab-roster': 'id' }, stats: { A: 'id', 'stats.table': 'data-loc', 'tab-stats': 'id' } });
  assert.deepEqual(build(sources("'<div id=\"part-' + 'end\">hide</div>'")).stats, { 'tab-stats': 'id' });
  assert.equal(JSON.stringify(registry), JSON.stringify(build(Object.fromEntries(Object.entries(files).reverse()))));
});

test('registers shared Statistics anchors in Reports and Statistics', () => {
  const registry = build(sources('function build() { return \'<div data-loc="stats.classAttendance"></div>\'; }'));
  assert.equal(registry.reports['stats.classAttendance'], 'data-loc');
  assert.equal(registry.stats['stats.classAttendance'], 'data-loc');
  const actual = require('../location-registry.js');
  assert.equal(actual.reports['stats.childAttendance'], 'data-loc');
  assert.equal(actual.reports['stats.nightFigures'], 'data-loc');
  assert.equal(actual.reports['stats.frame'], undefined);
});

test('rejects duplicate, unknown, interpolated, and concatenated declarations with source locations', () => {
  for (const [js, reason] of [
    ["'<p data-loc=\"stats.a\"></p><p data-loc=\"stats.a\"></p>'", /duplicate/i],
    ["'<p id=\"A\"></p><p id=\"A\"></p>'", /duplicate/i],
    ["'<p data-loc=\"missing.a\"></p>'", /prefix/i],
    ["'<p data-loc=\"roster.a\"></p>'", /prefix/i],
    ['`<p data-loc="stats.${x}"></p>`', /literal/i],
    ["'<p data-loc=\"stats.' + 'a\"></p>'", /literal/i],
    ["'<p data-loc=' + x + '></p>'", /literal/i],
    ["'<p' + (on ? ' data-loc=\"stats.a\"' : '') + '></p>'", /literal/i]
  ]) {
    assert.throws(() => build(sources('\n' + js)), err => /app-stats\.js:2/.test(err.message) && reason.test(err.message));
  }
});

test('detects stale output and checks the checked-in registry', () => {
  assert.throws(() => check('same\nold', 'same\nnew'), /location-registry\.js:2 is stale/);
  const run = spawnSync(process.execPath, [path.resolve(__dirname, '../../tools/generate-location-registry.js'), '--check'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
});

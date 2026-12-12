const assert = require('assert');
const { test } = require('node:test');
const { stripPageSize, stripCapIn } = require('../reports-season.js');

test('0 in uses a 10.5 × 8 in page with 7.75 in for strip rows', () => {
  assert.deepStrictEqual(stripPageSize('0in'), { width: 10.5, height: 8 });
  assert.strictEqual(stripCapIn({ stripMargin: '0in' }), 7.75);
});

test('positive margins keep Letter page sizing and row capacity', () => {
  for (const [stripMargin, capacity] of [['0.1in', 8.05], ['0.15in', 7.95], ['0.2in', 7.85], [undefined, 7.85]]) {
    assert.strictEqual(stripPageSize(stripMargin), null);
    assert(Math.abs(stripCapIn({ stripMargin }) - capacity) < 1e-9);
  }
});

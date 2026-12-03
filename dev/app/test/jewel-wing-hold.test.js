// N28, extended: Blue, Green and Red jewels are not handed out until the child's book Pilot Wing is earned, announced or given. Invented test club only.
// Usage: node test/jewel-wing-hold.test.js
const assert = require('assert');
const S = require('../season.js');
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('  ok   ' + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const fresh = () => { const s = S.blank('2026-27'); s.calendar = [{ Date: '2026-09-09', Quarter: 'Q1' }]; s.handbooks.k = 'WR 260916'; return s; };
test('a Green or Red jewel waits for the book Pilot Wing (not given yet)', () => {
  const s = fresh(); S.addAward(s, '2026-10-21', 'k', 'WR Green Jewel 1'); S.addAward(s, '2026-10-21', 'k', 'WR Red Jewel 2');
  assert.strictEqual(S.jewelWaitsForWing(s, 'k', 'Sparks', [], 'WR Green Jewel 1'), true);
  assert.strictEqual(S.jewelWaitsForWing(s, 'k', 'Sparks', [], 'WR Red Jewel 2'), true);
  assert.strictEqual(S.toHandOut(s, 'k', 'Sparks', []).some(r => r.award === 'WR Green Jewel 1'), false, 'not on the hand-out list');
});
test('once the Pilot Wing is earned, the Green and Red jewels are handed out', () => {
  const s = fresh(); S.addAward(s, '2026-10-21', 'k', 'WR Green Jewel 1'); S.addAward(s, '2026-10-28', 'k', 'WR Pilot Wing');
  assert.strictEqual(S.jewelWaitsForWing(s, 'k', 'Sparks', [], 'WR Green Jewel 1'), false);
  assert.strictEqual(S.toHandOut(s, 'k', 'Sparks', []).some(r => r.award === 'WR Green Jewel 1'), true);
});
test('a Blue jewel still waits for the wing, as before', () => {
  const s = fresh(); S.addAward(s, '2026-10-21', 'k', 'WR Blue Jewel 1');
  assert.strictEqual(S.jewelWaitsForWing(s, 'k', 'Sparks', [], 'WR Blue Jewel 1'), true);
});
test('a Pilot Wing itself never waits', () => {
  const s = fresh(); S.addAward(s, '2026-10-28', 'k', 'WR Pilot Wing');
  assert.strictEqual(S.jewelWaitsForWing(s, 'k', 'Sparks', [], 'WR Pilot Wing'), false);
});
console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);

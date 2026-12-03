// N95: the To do notes card lays out the Where column at a usable width (words wrap, not letters), and the buttons stay inside the card on a phone.
// The To do tab opens only after a Planning Center import, so this injects a card with the same classes and markup, and measures it.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const card = document.createElement('section');
    card.id = 'n95Card'; card.className = 'pcard flagcard'; card.style.cssText = 'position:fixed;left:0;top:0;width:100%;background:#fff;z-index:9999';
    const btn = '<button type="button">Go</button><button type="button">Edit</button><button type="button">Reply</button><button type="button">Hide</button><button type="button">Clear</button>';
    card.innerHTML = '<table class="roster"><thead><tr><th>Child</th><th>Where</th><th>Note</th><th>Added</th><th></th></tr></thead><tbody>' +
      '<tr><td>Clubbe</td><td>Notes and flags (5) › Clubberson Cleveland › Progress › Flight 3:16 › Reading</td><td class="wrap">TEST note text</td><td>2026-11-30</td><td>' + btn + '</td></tr></tbody></table>';
    document.body.appendChild(card);
  });
  const m = await page.evaluate(() => {
    const card = document.getElementById('n95Card'), r = card.querySelector('tbody tr'), where = r.cells[1], last = r.cells[4];
    const word = where.innerHTML.split(' ')[0];
    return {
      whereWidth: where.getBoundingClientRect().width,
      whereWrap: getComputedStyle(where).overflowWrap,
      lastWhite: getComputedStyle(last).whiteSpace,
      cardRight: card.getBoundingClientRect().right,
      lastRight: Math.max(...[...last.querySelectorAll('button')].map(b => b.getBoundingClientRect().right)),
      sideways: document.documentElement.scrollWidth > window.innerWidth,
      fontPx: parseFloat(getComputedStyle(where).fontSize)
    };
  });
  assert.ok(m.whereWidth >= 12 * m.fontPx * 0.9, 'the Where column is at least about 12em wide: ' + Math.round(m.whereWidth));
  assert.equal(m.whereWrap, 'break-word', 'words wrap at spaces (no mid-word breaks)');
  assert.equal(m.lastWhite, 'normal', 'the button cell may wrap');
  assert.ok(m.lastRight <= m.cardRight + 0.5, 'the buttons stay inside the card');
  assert.equal(m.sideways, false, 'no sideways page scroll at 390 wide');
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

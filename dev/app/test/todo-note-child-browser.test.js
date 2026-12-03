// N96: a note saved without its child gets the child named in its Where trail (the To do list's Child column); a trail that names no child, or two, gives none.
// Invented TEST roster only. The To do tab opens only after a Planning Center export is imported, so this checks the rule directly.
const { open } = require('./lib/app-page');

(async () => {
  const t = await open(), { page, assert } = t;
  const child = await page.evaluate(() => { const p = App.master.people.find(x => Model.isClubber(x)); return { id: p[Model.X.ID], name: Model.fullName(p) }; });
  const kidFor = trail => page.evaluate(trail => App.noteKid({ level: 'element', trail, note: 'TEST' }), trail);

  await t.test('a note saved without a child names the child in its trail', async () => {
    assert.equal(await kidFor(['Person', 'Progress', 'Reading', child.name]), child.id);
  });
  await t.test('a trail that names no child leaves the Child column blank', async () => {
    assert.equal(await kidFor(['Person', 'Progress', 'Reading']), '');
  });
  await t.test('a note that already has its child keeps it', async () => {
    assert.equal(await page.evaluate(id => App.noteKid({ kid: id, trail: ['Person', 'Reading'] }), child.id), child.id);
  });
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });

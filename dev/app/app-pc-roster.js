(this.AwanaVersions = this.AwanaVersions || {})['app-pc-roster.js'] = '1.0.1';
// N71 roster review: read one Planning Center signup, show what it would change, let the leader confirm which
// attendee is which person on this roster (stored on the person, undoable), and Apply the matched proposals as
// pending Planning Center changes. Needs App.pcClient (set by app-pc-connect.js) and the file's organization (App.pcOrg, from Options).
(function () {
  const App = window.App, esc = App.esc;
  const dialog = document.createElement('dialog');
  dialog.id = 'pcRosterReview';
  dialog.className = 'noprint';
  dialog.setAttribute('aria-labelledby', 'pcRosterTitle');
  document.body.appendChild(dialog);

  let signup = null;   // { signupId, snapshot } as read; never written to the file
  const REASONS = {
    'authorization-required': 'Connect Planning Center to read a signup.',
    'wrong-organization': 'That signup belongs to another organization.',
    'permission-denied': 'Your Planning Center login cannot read this signup.',
    'rate-limited': 'Planning Center is limiting requests. Try again shortly.',
    'local-already-linked': 'Another attendee in this signup is already linked to that person.',
    'invalid-link': 'Choose a person to link.',
    'wrong-signup': 'The signup read does not match the signup entered.',
  };
  const IDENTITY = {
    matched: 'Linked',
    unlinked: 'Not linked',
    ambiguous: 'Ambiguous: not used until it is resolved',
    'missing-local-record': 'Linked to a person no longer on this roster',
  };
  const reason = code => REASONS[code] || 'Planning Center could not be read (' + code + ').';
  const orgId = () => App.pcOrg();
  // Links are read from the people (x_PcAttendee keys) for the signup being reviewed; they are never kept elsewhere.
  const linksNow = () => signup ? PcRegistrations.linksFromPeople(App.master.people, { organizationId: orgId(), signupId: signup.signupId }) : [];
  const scopeNow = () => ({ organizationId: orgId(), signupId: signup.signupId });
  // Each write is one undoable change to the data file.
  const commit = fn => App.commitScope(() => { fn(); App.changed(); });

  function fieldText(value) {
    return value && value.status === 'value' ? value.value : value && value.status === 'blank' ? '(blank)' : '(not shared)';
  }
  function personName(id) {
    const person = App.master && App.master.people.find(p => p[Model.X.ID] === id);
    return person ? Model.fullName(person) : 'Unknown person';
  }
  function attendeeName(row) {
    const f = row.fields || {}, first = f.firstName && f.firstName.status === 'value' ? f.firstName.value : '', last = f.lastName && f.lastName.status === 'value' ? f.lastName.value : '';
    return (first + ' ' + last).trim() || 'Unnamed attendee';
  }

  function setStatus(text) { dialog.querySelector('#pcRosterStatus').textContent = text; }

  function render() {
    const rowsBox = dialog.querySelector('#pcRosterRows');
    if (!signup) { rowsBox.innerHTML = ''; return; }
    const preview = PcRegistrations.preview(App.master, signup.snapshot, { organizationId: orgId(), signupId: signup.signupId, links: linksNow() });
    if (preview.status !== 'complete') { rowsBox.innerHTML = '<p>' + esc(reason(preview.reason)) + '</p>'; return; }
    const people = App.master.people.slice().sort((a, b) => Model.fullName(a).localeCompare(Model.fullName(b)));
    const counts = { matched: 0, unlinked: 0, ambiguous: 0, proposed: 0 };
    const html = preview.rows.map((row, i) => {
      counts[row.identity] = (counts[row.identity] || 0) + 1;
      counts.proposed += row.changes.length;
      const linked = row.identity === 'matched' || row.identity === 'missing-local-record' || row.identity === 'ambiguous';
      const changes = row.changes.length ? '<ul>' + row.changes.map(c => '<li>' + esc(c.column) + ': ' + esc(c.from || '(blank)') + ' → ' + esc(c.to || '(blank)') + '</li>').join('') + '</ul>' : '';
      const detail = row.identity === 'matched' ? '<p class="status">Proposed, not applied:</p>' + changes : '';
      const pick = '<select data-pc-select="' + i + '"><option value="">Choose a person…</option>' +
        people.map(p => '<option value="' + esc(p[Model.X.ID]) + '">' + esc(Model.fullName(p)) + '</option>').join('') + '</select> ' +
        '<button type="button" data-pc-link="' + i + '">Link</button>';
      const undo = '<button type="button" data-pc-unlink="' + i + '">Unlink</button>';
      return '<li><strong>' + esc(attendeeName(row)) + '</strong> · registration ' + esc(row.registrationStatus) + '<br>' +
        esc(IDENTITY[row.identity] || row.identity) + (row.identity === 'matched' ? ': ' + esc(personName(row.id)) : '') +
        detail + '<div class="bar">' + (linked ? undo : pick) + '</div></li>';
    }).join('');
    rowsBox.innerHTML = '<p class="status">' + preview.rows.length + ' attendees: ' + counts.matched + ' linked, ' + counts.unlinked +
      ' not linked, ' + counts.ambiguous + ' ambiguous, ' + counts.proposed + ' proposed change' + (counts.proposed === 1 ? '' : 's') +
      '. Linking does not change any field. Apply records the matched, non-blank proposals as pending Planning Center changes.</p>' +
      '<div class="bar"><button type="button" data-pc-apply' + (counts.proposed ? '' : ' disabled') + '>Apply ' + counts.proposed + ' as pending change' + (counts.proposed === 1 ? '' : 's') + '</button></div><ul>' + html + '</ul>';
  }

  async function readSignup() {
    const signupId = dialog.querySelector('[name=pcSignup]').value.trim(), organizationId = orgId();
    if (!App.pcClient) { setStatus('Not connected to Planning Center in this session.'); return; }
    if (!organizationId) { setStatus('Planning Center organization is not confirmed yet.'); return; }
    setStatus('Reading the signup…');
    const snapshot = await PcRegistrations.readSignup(App.pcClient, { organizationId, signupId });
    if (!dialog.open) return;
    if (snapshot.status !== 'complete') { signup = null; setStatus(reason(snapshot.reason)); render(); return; }
    signup = { signupId, snapshot };
    setStatus('Read ' + snapshot.attendees.length + ' attendees. Confirm who is who; no change is made to the roster.');
    render();
  }

  function link(i) {
    const row = signup && PcRegistrations.preview(App.master, signup.snapshot, { organizationId: orgId(), signupId: signup.signupId, links: linksNow() }).rows[i];
    const choice = dialog.querySelector('[data-pc-select="' + i + '"]');
    if (!row || !choice || !choice.value) { setStatus(reason('invalid-link')); return; }
    const result = PcRegistrations.linkAttendee(linksNow(), { ...scopeNow(), attendeeId: row.attendeeId, id: choice.value });
    if (!result.ok) { setStatus(reason(result.reason)); return; }
    commit(() => PcRegistrations.syncLinks(App.master.people, result.links, scopeNow()));
    setStatus('Linked. Undo reverses it.');
    render();
  }

  // Apply: every matched, non-blank proposal becomes a pending Planning Center change, the same as a change made
  // by hand. The fields themselves keep their values until the next export matches them. Recomputed from the
  // current roster just before writing.
  function apply() {
    if (!signup) return;
    const preview = PcRegistrations.preview(App.master, signup.snapshot, { ...scopeNow(), links: linksNow() });
    if (preview.status !== 'complete') { setStatus(reason(preview.reason)); return; }
    const plan = PcRegistrations.applyPlan(preview);
    if (!plan.changes.length) { setStatus('Nothing to apply' + (plan.blank ? '. ' + plan.blank + ' blank value(s) are not applied.' : '.')); return; }
    commit(() => plan.changes.forEach(c => {
      const person = App.master.people.find(p => p[Model.X.ID] === c.personId);
      if (person) Model.setField(person, c.column, c.to);
    }));
    setStatus('Applied ' + plan.changes.length + ' pending Planning Center change(s).' + (plan.blank ? ' ' + plan.blank + ' blank value(s) were not applied.' : '') +
      ' They show in reports until the next export matches them.');
    render();
  }

  function unlink(i) {
    const row = signup && PcRegistrations.preview(App.master, signup.snapshot, { organizationId: orgId(), signupId: signup.signupId, links: linksNow() }).rows[i];
    if (!row) return;
    const kept = PcRegistrations.unlinkAttendee(linksNow(), { ...scopeNow(), attendeeId: row.attendeeId });
    commit(() => PcRegistrations.syncLinks(App.master.people, kept, scopeNow()));
    setStatus('Unlinked. Undo reverses it.');
    render();
  }

  function open() {
    if (!App.master) { App.showTab('roster'); return; }
    signup = null;
    dialog.innerHTML = '<h2 id="pcRosterTitle">Review a Planning Center signup</h2>' +
      '<p>See who is in a signup and what it would change. Confirm who each attendee is. This does not change the roster or Planning Center.</p>' +
      '<p class="status" id="pcRosterStatus" role="status"></p>' +
      '<div class="bar"><label>Signup ID <input type="text" name="pcSignup" inputmode="numeric"></label> ' +
      '<button type="button" data-pc-read' + (App.pcClient ? '' : ' disabled') + '>Read signup</button></div>' +
      '<div id="pcRosterRows"></div>' +
      '<div class="dlgbtns"><button type="button" data-pc-close>Close</button></div>';
    dialog.showModal();
    setStatus(App.pcClient ? '' : 'Not connected to Planning Center in this session.');
  }

  dialog.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-pc-close')) { dialog.close(); return; }
    if (b.hasAttribute('data-pc-read')) { readSignup(); return; }
    if (b.hasAttribute('data-pc-apply')) { apply(); return; }
    if (b.hasAttribute('data-pc-link')) { link(+b.dataset.pcLink); return; }
    if (b.hasAttribute('data-pc-unlink')) { unlink(+b.dataset.pcUnlink); }
  });
  dialog.addEventListener('close', () => { signup = null; });
  document.addEventListener('click', e => { if (e.target.closest('[data-pc-roster]')) open(); });
})();

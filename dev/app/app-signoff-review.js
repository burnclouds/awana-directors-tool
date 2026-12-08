(this.AwanaVersions = this.AwanaVersions || {})['app-signoff-review.js'] = '1.1.2';
// N72: a local, read-only review of the committed season.
(function () {
  const App = window.App, esc = App.esc, button = '<button type="button" data-sign-review>Review sign-off dates</button>';
  const dialog = document.createElement('dialog');
  dialog.id = 'signoffReview';
  dialog.className = 'noprint';
  dialog.setAttribute('aria-labelledby', 'signoffReviewTitle');
  document.body.appendChild(dialog);
  let source, options, rows, notice = '';      // notice: what the last action did, shown on the dialog

  function sectionLabel(season, person, item) {
    const books = season.config.books || {}, group = person && Model.groupOf(Model.room(person));
    const book = books[item.book], template = (season.config.progress || {})[(book || {}).group || group];
    const [block, ...parts] = item.key.split('.');
    const blocks = template && (item.book === 'common' ? template.common : template.perBook);
    const part = (blocks || []).find(b => b.key === block);
    const label = part ? part.label + ' · ' + parts.join('.') : item.key;
    return item.book === 'common' ? label : ((book || {}).name || item.book) + ' · ' + label;
  }

  function message(item) {
    if (item.reason === 'non-club') return 'Signed on a non-club date.';
    if (item.reason === 'no-present') return 'Signed on a club night with no Present mark.' + (item.emptyNight ? ' No attendance entered for this night.' : '');
    // N98: say what the leader does. A sign-off on a date that is not on the calendar needs the days without club confirmed below.
    return item.reason === 'person' ? 'No matching person in this file.' : 'This date is not on the calendar. Confirm the days without club under Calendar coverage, or add the club nights to the calendar.';
  }

  function list(title, items, season, people, view) {
    if (!items.length) return '';
    let date = '', html = '<h3>' + title + ' (' + items.length + ')</h3>';
    items.forEach(item => {
      if (item.date !== date) {
        html += (date ? '</ul>' : '') + '<h4>' + esc(item.date) + '</h4><ul>';
        date = item.date;
      }
      const person = people.get(item.id), i = rows.push(item) - 1;
      html += '<li><strong>' + esc(person ? Model.fullName(person) : 'Unknown person') + '</strong> · ' + esc(sectionLabel(season, person, item)) +
        '<p>' + esc(message(item)) + '</p>' +
        (person ? '<div class="bar">' + (Model.isClubber(person) && ['Cubbies', 'Sparks', 'T&T'].includes(Model.groupOf(Model.room(person))) ? '<button type="button" data-review-progress="' + i + '">Open Progress</button>' : '') +
          (SignoffReview.dateStatus(view, date) === 'club' && Model.isActive(person) ? '<button type="button" data-review-attend="' + i + '">Open Attendance</button>' : '') +
          '</div>' : '') + '</li>';
    });
    return html + '</ul>';
  }

  function refresh() {
    if (!dialog.open) return;
    if (source !== App.season) { dialog.close(); return; }
    const data = App.signoffReviewData();
    if (!data) return;
    const { season, pending } = data, out = SignoffReview.local(season, options);
    const { view, warnings, unresolved } = out;
    const controls = dialog.querySelector('fieldset'), from = controls.elements.coverageFrom, through = controls.elements.coverageThrough;
    controls.disabled = view.status !== 'ready';
    from.min = through.min = view.from;
    from.max = through.max = view.through;
    if (!from.value) from.value = view.from;
    if (!through.value) through.value = view.last;
    rows = [];
    const people = new Map(Model.fromRoster(season.roster).people.map(p => [p[Model.X.ID], p]));
    const status = view.status === 'season-end-needed' ? 'Enter a season end to review this file.' :
      view.status === 'calendar-needed' ? 'Calendar needs review. Add current-season club nights before comparing sign-offs.' :
        'Review period ' + view.from + ' through ' + view.through + '.';
    dialog.querySelector('#signoffReviewStatus').textContent = status +
      (pending ? ' Unapplied edits are excluded.' : '') +
      (options.coverage && !view.confirmed ? ' Enter a date range within the review period.' : '') +
      (notice ? ' ' + notice : '');
    dialog.querySelector('#signoffReviewRows').innerHTML = list('Check these sign-offs', warnings, season, people, view) +
      list('Needs more information', unresolved, season, people, view) +
      (view.status === 'ready' && !warnings.length && !unresolved.length ? '<p>No dated sign-offs to review.</p>' : '');
  }

  function open() {
    const data = App.signoffReviewData();
    if (!data || dialog.open) return;
    source = App.season; notice = '';
    // N98: the season end and the confirmed coverage are saved in the file (config), so they last between openings.
    const cfg = App.season.config;
    options = { timeZone: cfg.timeZone || SignoffReview.DEFAULT_TIME_ZONE, seasonEnd: cfg.seasonEnd || '', coverage: cfg.coverageConfirmed || null };
    const setting = options.timeZone, zoneOption = (value, label) => '<option value="' + value + '"' + (setting === value ? ' selected' : '') + '>' + label + '</option>';
    const initial = SignoffReview.schedule(data.season);
    dialog.innerHTML = '<h2 id="signoffReviewTitle">Review sign-off dates</h2>' +
      '<p>Check when a sign-off was recorded. Children can complete sections between meetings, and attendance may still need to be entered.</p>' +
      '<p class="status" id="signoffReviewStatus" role="status"></p>' +
      '<form id="signoffReviewFilters">' +
        '<p><label>Club time zone <select name="timeZone">' +
          zoneOption('America/New_York', 'Eastern (New York)') + zoneOption('America/Chicago', 'Central') +
          zoneOption('America/Denver', 'Mountain') + zoneOption('America/Los_Angeles', 'Pacific') +
          zoneOption('system', 'This device’s time zone') +
        '</select></label></p>' +
        (initial.status !== 'season-end-needed' ? '' : '<p><label>Season end <input type="date" name="seasonEnd"></label> <button type="submit" name="reviewEnd">Set end</button></p>') +
        '<fieldset><legend>Calendar coverage</legend><p>Confirm a range where dates missing from the calendar were days without club.</p>' +
        '<div class="bar"><label>From <input type="date" name="coverageFrom"></label> <label>Through <input type="date" name="coverageThrough"></label> ' +
        '<button type="submit" name="confirmCoverage">Confirm coverage</button></div></fieldset>' +
      '</form><div id="signoffReviewRows"></div>' +
      // Check-Ins comparison (N72 phase 3). Buttons only; no form submit. Needs App.checkInsClient (set by the Planning Center connection step). N71 gate: shown only when App.planningCenterOn.
      (App.planningCenterOn ? '<fieldset id="checkInsPanel"><legend>Compare with Check-Ins</legend>' +
        '<p class="status" id="checkInsStatus" role="status"></p>' +
        '<div class="bar"><label>Event ID <input type="text" name="checkEvent" inputmode="numeric"></label> ' +
        '<label>Club night <input type="date" name="checkDate"></label> ' +
        '<button type="button" data-checkins-find>Find session times</button></div>' +
        '<div id="checkInsTimes"></div><div id="checkInsResult"></div></fieldset>' : '') +
      '<div class="dlgbtns"><button type="button" data-review-close>Close</button></div>';
    dialog.showModal();
    setCheckInsStatus();
    refresh();
  }

  dialog.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target.elements;
    // N98: saved in the file (config.seasonEnd, config.coverageConfirmed) with History, and the result is said on the dialog.
    const cfg = App.season.config, realDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d + 'T00:00:00Z'));
    const open = () => { const o = SignoffReview.local(App.season, options); return o.warnings.length + o.unresolved.length; };
    const before = open();
    if (e.submitter && e.submitter.name === 'reviewEnd') {
      const v = f.seasonEnd.value;
      if (!realDate(v)) { notice = 'Enter a real season end date first.'; refresh(); return; }
      cfg.seasonEnd = v; delete cfg.coverageConfirmed; options.seasonEnd = v; options.coverage = null;
      notice = 'Season end saved: ' + v + '.';
    } else {
      const from = f.coverageFrom.value, through = f.coverageThrough.value;
      if (!realDate(from) || !realDate(through) || from > through) { notice = 'Enter a From date on or before a Through date.'; refresh(); return; }
      cfg.coverageConfirmed = { from, through }; options.coverage = cfg.coverageConfirmed;
      const now = open(), cleared = before - now;
      notice = 'Coverage confirmed from ' + from + ' through ' + through + '. ' + cleared + ' item' + (cleared === 1 ? '' : 's') + ' cleared; ' + now + ' still ' + (now === 1 ? 'needs' : 'need') + ' review.';
    }
    App.touch();
    refresh();
  });
  dialog.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-review-close')) { dialog.close(); return; }
    const item = (rows || [])[+(b.dataset.reviewProgress ?? b.dataset.reviewAttend)];
    if (!item) return;
    const p = App.master && App.master.people.find(p => p[Model.X.ID] === item.id);
    if (!p) return;
    dialog.close();
    const go = () => {
      if (b.hasAttribute('data-review-progress')) {
        if (item.book !== 'common') App.sheets.focus(item.id, item.book);
        App.showPerson(item.id, { sub: 'progress' });
      } else {
        App.places.attend.set({ date: item.date, room: Model.room(p) });
        App.showTab('attend');
      }
    };
    if (!App.resolveDraft || App.resolveDraft(go)) go();
  });
  // ---- Check-Ins comparison (N72 phase 3). Read-only: nothing here writes to the season or to Planning Center.
  const CHECK_IN_WARNINGS = {
    'check-in-without-present': 'Checked in, but no local Present mark.',
    'present-without-check-in': 'Marked present, but no check-in in the selected session.',
  };
  const CHECK_IN_UNRESOLVED = {
    'unlinked-check-in': 'A check-in is not linked to anyone on this roster.',
    'ambiguous-check-in': 'A check-in matches more than one person, so it is not counted.',
    'unlinked-local-present': 'Marked present, but not linked to a Planning Center person.',
    'incomplete-identity-coverage': 'Some check-ins could not be matched, so absence is not claimed.',
  };
  const CHECK_IN_UNAVAILABLE = {
    'authorization-required': 'Connect Planning Center to compare with Check-Ins.',
    'scope-unconfirmed': 'Enter a valid event ID and a club night in this review’s period.',
    'out-of-scope': 'That date is not a club night in this review’s period.',
    'rate-limited': 'Planning Center is limiting requests. Try again shortly.',
    'canceled': 'The comparison was canceled.',
  };
  let checkIns = null;   // the last session list read, with its date and zone; never written to the file
  const checkInsCurrent = () => dialog.open && source === App.season && App.season === checkInsCurrent.season;
  const unavailableText = read => CHECK_IN_UNAVAILABLE[read.reason] || 'Check-Ins could not be read (' + read.reason + '). Local review continues.';
  function setCheckInsStatus() {
    const connected = !!App.checkInsClient;
    // The Check-Ins panel is absent when the live gate is off: nothing to set, and the local review still opens.
    const find = dialog.querySelector('[data-checkins-find]'), status = dialog.querySelector('#checkInsStatus');
    if (!find || !status) return;
    find.disabled = !connected;
    status.textContent = connected ? 'Connected. Choose an event and a club night.' :
      'Not connected to Planning Center in this session. The local review is complete without it.';
  }
  async function findTimes() {
    const season = App.season, eventId = dialog.querySelector('[name=checkEvent]').value.trim();
    const date = dialog.querySelector('[name=checkDate]').value;
    checkInsCurrent.season = season;
    const found = await SignoffReview.readEventTimes({ client: App.checkInsClient, eventId, date, timeZone: options.timeZone, isCurrent: checkInsCurrent });
    if (!checkInsCurrent()) return;
    checkIns = found.status === 'complete' ? { eventId, date, timeZone: found.timeZone, candidates: found.candidates } : null;
    const box = dialog.querySelector('#checkInsTimes'), out = dialog.querySelector('#checkInsResult');
    out.innerHTML = '';
    if (found.status !== 'complete') { box.innerHTML = '<p>' + esc(unavailableText(found)) + '</p>'; return; }
    if (!found.candidates.length) { box.innerHTML = '<p>No event time starts on that club night.</p>'; return; }
    const fmt = iso => new Date(iso).toLocaleString('en-US', { timeZone: found.timeZone, dateStyle: 'medium', timeStyle: 'short' });
    box.innerHTML = '<fieldset><legend>Session' + (found.candidates.length > 1 ? 's (choose one)' : '') + '</legend>' +
      found.candidates.map((c, i) => '<label><input type="radio" name="checkTime" value="' + esc(c.id) + '"' + (i === 0 && found.candidates.length === 1 ? ' checked' : '') + '> ' +
        esc(c.name || 'Event time ' + c.id) + ' · ' + esc(fmt(c.startsAt)) + '</label><br>').join('') +
      '<button type="button" data-checkins-compare>Compare selected session</button></fieldset>';
  }
  async function compare() {
    const picked = dialog.querySelector('input[name=checkTime]:checked');
    if (!checkIns || !picked) { dialog.querySelector('#checkInsResult').innerHTML = '<p>Choose a session first.</p>'; return; }
    // Identity links for Check-Ins are not stored yet (the person-level link waits for the parity check), so none are used here.
    const season = App.season, links = [], org = App.pcOrg ? App.pcOrg() : null;      // App.pcOrg comes from app-pc-connect.js, which the live build does not include
    const time = checkIns.candidates.find(c => c.id === picked.value);
    checkInsCurrent.season = season;
    const read = await SignoffReview.readCheckIns({ client: App.checkInsClient, season, options, organizationId: org, eventId: checkIns.eventId,
      date: checkIns.date, timeZone: options.timeZone, selected: [time], isCurrent: checkInsCurrent });
    if (!checkInsCurrent()) return;
    const out = dialog.querySelector('#checkInsResult');
    if (read.status !== 'complete') { out.innerHTML = '<p>' + esc(unavailableText(read)) + '</p>'; return; }
    const result = SignoffReview.checkIns({ season, options, organizationId: org, eventId: checkIns.eventId, date: checkIns.date,
      sessions: read.sessions, coveredIds: Object.keys(season.roster.people || {}),
      verifiedIds: PlanningCenterIdentity.localIds(links, { organizationId: org }),
      resolvePerson: args => PlanningCenterIdentity.resolve(links, args) });
    if (result.status !== 'complete') { out.innerHTML = '<p>' + esc(unavailableText(result)) + '</p>'; return; }
    const people = new Map(Model.fromRoster(season.roster).people.map(p => [p[Model.X.ID], p]));
    const name = id => { const p = people.get(id); return esc(p ? Model.fullName(p) : 'Unknown person'); };
    out.innerHTML = '<p>Agreed: ' + result.agreements.length + ' child' + (result.agreements.length === 1 ? '' : 'ren') + ' checked in and marked present.</p>' +
      (result.warnings.length ? '<h3>Check these (' + result.warnings.length + ')</h3><ul>' +
        result.warnings.map(w => '<li><strong>' + name(w.id) + '</strong> · ' + esc(CHECK_IN_WARNINGS[w.reason] || w.reason) + '</li>').join('') + '</ul>' : '') +
      (result.unresolved.length ? '<h3>Needs more information (' + result.unresolved.length + ')</h3><ul>' +
        result.unresolved.map(u => '<li>' + (u.id ? '<strong>' + name(u.id) + '</strong> · ' : '') + esc(CHECK_IN_UNRESOLVED[u.reason] || u.reason) + '</li>').join('') + '</ul>' : '') +
      '<p class="status">Only the session you chose is compared. Nothing was changed in this file or in Planning Center.</p>';
  }
  dialog.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-checkins-find')) findTimes();
    else if (b.hasAttribute('data-checkins-compare')) compare();
  });
  dialog.addEventListener('change', e => {
    if (!e.target || e.target.name !== 'timeZone') return;
    // Saved in the data file like startTab: the default is stored as absence, and History and Undo see it as a config change.
    const value = e.target.value, cfg = App.season.config;
    if (value === SignoffReview.DEFAULT_TIME_ZONE) delete cfg.timeZone; else cfg.timeZone = value;
    options.timeZone = value;
    App.touch();
    refresh();
  });
  // options stay: open() rebuilds them, and the submit handler reads them before any reopen (a null here made refresh throw, so the dialog's notice never showed).
  // A close event can arrive after the dialog was reopened: clear the source only if it is still closed, or the reopened dialog closes itself on its next refresh.
  dialog.addEventListener('close', () => { if (!dialog.open) source = null; });
  document.addEventListener('click', e => { if (e.target.closest('[data-sign-review]')) open(); });
  App.signoffReviewButton = button;
  App.onRefresh.push(refresh);
})();

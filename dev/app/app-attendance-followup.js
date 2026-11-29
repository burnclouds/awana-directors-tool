(this.AwanaVersions = this.AwanaVersions || {})['app-attendance-followup.js'] = '1.0.0';
// N88: the Attendance-only preview of applied marks.
(function () {
  const App = window.App, Followup = window.AttendanceFollowup;
  const esc = Model.esc, dateLabel = date => esc(Model.md(date));
  const dialog = document.createElement('dialog');
  dialog.id = 'attendFollowup';
  dialog.className = 'noprint';
  dialog.setAttribute('aria-labelledby', 'attendFollowupTitle');
  document.body.appendChild(dialog);
  let source = null;

  const reasons = {
    cancelled: 'Cancelled', 'no-club': 'No club', event: 'Event', closure: 'Closure with recorded activity',
    holiday: 'Easter week', 'not-held': 'Not held', 'not-entered': 'Not entered for this class',
    tonight: 'Tonight', future: 'Still ahead'
  };

  function draw(data, initial) {
    const { season, pending } = data, calendar = season.calendar, today = App.today();
    const start = Followup.seasonStart(season, calendar), yesterday = Followup.yesterday(today);
    const people = Model.fromRoster(season.roster).people;
    const { rooms, keptRoom } = App.attendanceFollowupClasses(people);
    const filters = dialog.querySelector('.followup-filters');
    const room = filters.querySelector('[name="room"]'), from = filters.querySelector('[name="from"]');
    const through = filters.querySelector('[name="through"]'), threshold = filters.querySelector('[name="threshold"]');
    const oldRoom = initial ? App.locationViews.attend.get().room : room.value;
    const selected = [oldRoom, keptRoom, rooms[0]].find(name => rooms.includes(name)) || '';
    if (rooms.length !== room.options.length || rooms.some((name, i) => name !== room.options[i].value)) {
      room.replaceChildren(...rooms.map(name => new Option(name, name)));
    }
    room.value = selected;
    for (const input of [from, through]) {
      input.min = start;
      input.max = yesterday;
    }
    if (initial) {
      from.value = start;
      through.value = yesterday;
    }
    filters.disabled = !selected;
    const children = people.filter(p => Model.isActive(p) && Model.isClubber(p) && Model.room(p) === selected);
    const names = new Map(children.map(p => [p[Model.X.ID], Model.fullName(p)]));
    const out = Followup.preview(season, calendar, {
      room: selected, people: children.map(p => ({ id: p[Model.X.ID], joined: p[Model.X.FIRST_SEEN] })),
      from: from.value, through: through.value, today, threshold: +threshold.value
    });
    const counted = out.nights.filter(n => n.counted);
    let status = 'No active children’s classes are available.';
    if (selected) {
      status = out.from ? selected + ' · ' + Model.md(out.from) + ' to ' + Model.md(out.through) + ' · ' +
        counted.length + ' counted ' + (counted.length === 1 ? 'night.' : 'nights.') : 'Choose an available date range.';
      if (out.from && !counted.length) status += ' Attendance hasn’t been entered for this class on any held night in this range.';
    }
    dialog.querySelector('[role="status"]').textContent = status + (pending ? ' Unapplied edits are excluded.' : '');
    dialog.querySelector('.followup-counted').textContent = counted.map(n => Model.md(n.date)).join(', ') || 'None';
    dialog.querySelector('.followup-excluded').innerHTML = out.nights.filter(n => !n.counted)
      .map(n => '<li>' + dateLabel(n.date) + ' · ' + esc(reasons[n.reason]) + '</li>').join('') || '<li>None</li>';
    const listed = out.listed.sort((a, b) => b.missed - a.missed || names.get(a.id).localeCompare(names.get(b.id)));
    const rows = listed.map(p => '<tr><td>' + esc(names.get(p.id)) + '</td><td>' + p.missed + '</td><td>' +
      dateLabel(p.since) + '</td><td>' + (p.lastPresent ? dateLabel(p.lastPresent) : 'not this season') + '</td><td>' +
      p.counted + (p.joinedFrom > out.from ? ' (from ' + dateLabel(p.joinedFrom) + ')' : '') + '</td></tr>').join('');
    const unknown = out.unknownJoin.map(id => names.get(id)).sort((a, b) => a.localeCompare(b));
    dialog.querySelector('.followup-results').innerHTML =
      '<div class="followup-table"><table><thead><tr><th scope="col">Name</th><th scope="col">Missed in a row</th>' +
      '<th scope="col">Since</th><th scope="col">Last present</th><th scope="col">Counted nights for this child</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5">No children meet the threshold.</td></tr>') + '</tbody></table></div>' +
      (out.from ? '<p>' + out.belowThreshold + ' other ' + (out.belowThreshold === 1 ? 'child' : 'children') +
        ' in this class missed fewer than ' + esc(threshold.value) + ' in a row.</p>' : '') +
      (unknown.length ? '<div class="followup-table"><table><tbody><tr><th scope="row">Joining date not known</th><td>' +
        unknown.map(esc).join(', ') + '</td></tr></tbody></table></div>' +
        '<p>On the roster with no date, and not marked present this season.</p>' : '');
  }

  function clear() {
    source = null;
    dialog.replaceChildren();
  }

  function close() {
    dialog.close();
    clear();
  }

  function refresh() {
    if (!dialog.open) return;
    if (source !== App.season) { close(); return; }
    draw(App.signoffReviewData(), false);
  }

  function open() {
    const data = App.signoffReviewData();
    if (!data || dialog.open || App.tab !== 'attend') return;
    source = App.season;
    dialog.innerHTML = '<h2 id="attendFollowupTitle">Attendance follow-up</h2>' +
      '<fieldset class="followup-filters"><legend>Filters</legend><label>Class <select name="room"></select></label>' +
      '<label>From <input type="date" name="from"></label><label>Through <input type="date" name="through"></label>' +
      '<label>Missed at least <select name="threshold"><option>2</option><option selected>3</option>' +
      '<option>4</option><option>5</option><option>6</option></select></label></fieldset>' +
      '<p class="status" role="status"></p><h3>Counted nights</h3><p class="followup-counted"></p>' +
      '<details open><summary>Not counted</summary><ul class="followup-excluded"></ul></details>' +
      '<div class="followup-results"></div><p>Private preview. Nothing here is saved, printed or sent. Close it when you are done.</p>' +
      '<div class="dlgbtns"><button type="button">Close</button></div>';
    draw(data, true);
    dialog.showModal();
  }

  dialog.addEventListener('change', refresh);
  dialog.addEventListener('click', e => { if (e.target.closest('.dlgbtns button')) close(); });
  dialog.addEventListener('close', () => { if (!dialog.open) clear(); });
  document.getElementById('attendBar').addEventListener('click', e => {
    if (e.target.closest('[data-attend-followup]')) open();
  });
  App.onRefresh.push(refresh);
})();

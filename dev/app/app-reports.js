(this.AwanaVersions = this.AwanaVersions || {})['app-reports.js'] = '1.0.4';
// Reports tab drawing, report options, and printing share state within this controller.
(function () {
  const App = window.App, { esc } = App, { X } = Model;
  const $ = id => document.getElementById(id);
  const reportToday = App.today, reportShowTab = App.showTab;

  // ---------- reports ----------
  const sel = $('rSel'), reportOptionsDialog = $('reportOptions');
  let reportFiltersChanged = false, previousReportTitle = '';
  // Report groups (the sub-tabs above the report box): each one shows only its own reports in the one list below, so the list and everything that picks a report from it (showReport, the tests) work as before.
  // The group of a report is looked up here, not stored with the report. The group chosen is for this visit only.
  const RSUBS = { attend: ['attendance', 'attendDates'], teams: ['teams', 'binderTeams', 'standings'], binders: ['binderClass', 'binderAll', 'volunteers', 'photos', 'noteSheets', 'clubCalendar'], progress: ['progressSheets', 'awardsByChild', 'ceremony', 'handOut', 'booksYear', 'handbooks', 'paceWatch'] };
  const subOf = v => /^bundle:/.test(v) ? 'binders' : Object.keys(RSUBS).find(k => RSUBS[k].includes(v)) || 'other';      // everything else (uniforms, lessons, Planning Center changes) is "Other"
  let rsub = 'attend'; const lastIn = {};
  let classPrint = null;
  const classPrintId = 'bundle:myclass', coverId = 'bundle:cover';
  let coverPacket = null, coverPrevious = null, coverDraw = null, coverLock = null;
  const isCover = () => !!coverPrevious && sel.value === coverId;
  const coverIsCurrent = () => !!coverPacket && coverPacket.gen === App.coverContext.generation();
  const coverActiveRooms = () => App.coverContext.rooms();
  const coverRooms = () => coverPacket.scope === 'all' ? coverActiveRooms() : [coverPacket.room].filter(room => !!room);
  const coverRoom = () => {
    const rooms = coverRooms();
    return rooms.includes(coverPacket.current) ? coverPacket.current : rooms[0] || '';
  };
  const coverNightValid = () => coverIsCurrent() && App.coverContext.nights().includes(coverPacket.date);
  const coverItems = (room, first) => Reports.coverItems({ master: App.master, room, first, include: coverPacket.include });
  const coverBundle = () => ({ name: 'Cover a class', items: coverNightValid() ? coverItems(coverRoom(), coverRoom() === coverRooms()[0]) : [] });
  const coverQuarter = () => App.quarterOf(coverPacket.date);
  const coverKey = room => coverPacket.date + '|' + room;
  const standardClassBinder = Reports.DEFAULT_BUNDLES().find(b => b.perClass);
  const isClassPrint = () => classPrint && sel.value === classPrintId;
  const classPrintLabels = {
    attendance: 'Attendance sheets',
    binderClass: 'Emergency, medical and photos',
    volunteers: 'Volunteer contact list',
    progressSheets: 'Progress sheets'
  };
  let binderSel = null, binderPrefs = null;      // binderSel: the binders chosen in the Print class binders pop-up ({ name, items }); binderPrefs: the pop-up's last settings, kept for the visit
  function applySub() {
    [...sel.options].forEach(o => { o.hidden = subOf(o.value) !== rsub; });
    sel.querySelectorAll('optgroup').forEach(g => { g.hidden = rsub !== 'binders'; });
    document.querySelectorAll('#rSubs button[data-rsub]').forEach(b => { const on = b.dataset.rsub === rsub; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('btnCoverPacket').hidden = rsub !== 'binders' || isCover();
    $('btnCoverPacket').disabled = !App.season;
    $('btnBinders').hidden = rsub !== 'binders';      // the Binders button belongs to the Binders group (its progress-sheet tick is in its pop-up)
  }
  // Reports, then the club's report bundles (several reports printed as one job; defined on Options). Rebuilt when the data changes because the bundles live in the data file.
  function fillReportSel() {
    const keep = sel.value, bs = Reports.bundlesOf(App.season);
    sel.innerHTML = Reports.LIST.filter(r => !r.hidden).map(r => '<option value="' + r.id + '">' + esc(r.title) + '</option>').join('') + '<optgroup label="Print several at once">' + (coverPrevious ? '<option value="' + coverId + '">Cover a class · Packet</option>' : '') + (classPrint ? '<option value="' + classPrintId + '">My class · Class binder</option>' : '') + (binderSel ? '<option value="bundle:picked">Last made in Print class binders: ' + esc(binderSel.name) + '</option>' : '') + bs.map((b, i) => '<option value="bundle:' + i + '">' + esc(b.name) + ' (bundle)</option>').join('') + '</optgroup>';
    sel.value = [...sel.options].some(o => o.value === keep) ? keep : (Reports.LIST[0] || {}).id;
    rsub = subOf(sel.value); applySub();
  }
  fillReportSel(); App.fillReportSel = fillReportSel;
  let bundleQ = '';      // the quarter chosen for a bundle; empty until chosen, then it is the next quarter
  const reportQuarter = () => App.reportHost.locationQuarter?.report === sel.value ? App.reportHost.locationQuarter.quarter : App.settings.quarter;
  $('sQuarter').value = App.settings.quarter;
  const bundleOf = () => isCover() ? coverBundle() : isClassPrint() ? standardClassBinder : sel.value === 'bundle:picked' ? binderSel : /^bundle:\d+$/.test(sel.value) ? Reports.bundlesOf(App.season)[+sel.value.slice(7)] || null : null;
  const printQuarter = () => isCover() ? coverQuarter() : isClassPrint() ? classPrint.quarter : bundleQ;
  const validClassPrint = () => {
    const current = App.myClass?.get();
    return current && !current.missing && App.master &&
      (!classPrint.room || Reports.kids(App.master).some(p => Model.room(p) === classPrint.room));
  };
  function clearClassPages() {
    $('myClassPages').replaceChildren();
    $('myClassPages').hidden = true;
  }
  function tagClassSheets(html, id, item) {
    const template = document.createElement('template');
    template.innerHTML = html;
    template.content.querySelectorAll('.sheet').forEach(sheet => {
      sheet.dataset.binderReport = id;
      if (isCover()) {
        sheet.dataset.binderRoom = item.room;
        sheet.dataset.blankForm ||= 'false';
      }
    });
    return template.innerHTML;
  }
  const isNightPack = b => b && b.name === 'Club night pack' && ['announceList', 'handOut'].every(id => b.items.some(i => i.report === id));
  $('btnPackSlides').addEventListener('click', () => { closeReportOptions(); App.openAwardSlides(); });
  // The reports a bundle prints: a perClass bundle (the standard Class binder) takes its class from the Class picker, and a class gets no progress sheets for Puggles.
  function bundleItems(b) {
    const room = b === standardClassBinder ? classPrint.room : !!b.perClass && b !== binderSel ? $('oRoomSel').value : '';
    return room ? (b.items || []).filter(i => !(i.report === 'progressSheets' && Model.groupOf(room) === 'Puggles')).map(i => i.report === 'volunteers' ? i : Object.assign({}, i, { room })) : (b.items || []);
  }
  function renderPackColoringSheets(date) {
    const panel = $('packColoringSheets');
    const sheets = Calendar.coloringSheets(App.season?.config, App.calendar, date);
    const counts = {};
    if (App.master) Reports.kids(App.master).forEach(p => { const g = Model.groupOf(Model.room(p)); counts[g] = (counts[g] || 0) + 1; });
    panel.hidden = false;
    panel.innerHTML = '<h4>Coloring sheets' + (date ? ' for ' + esc(Calendar.short(date)) : '') + '</h4>' +
      (sheets.length ? '<p class="status">Open each PDF and print it from your browser. Suggested copies include every active clubber in the group.</p><ul>' +
        sheets.map(s => '<li>' + esc(s.group + (s.lesson ? ' · ' + s.lesson : '')) + ' · ' + (counts[s.group] || 0) + ' suggested <a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">Open PDF</a></li>').join('') + '</ul>' :
        '<p class="status">Add a PDF link under a group’s lesson in Calendar → Lessons by week.</p>');
  }
  function coverSelect(id, options, value) {
    const select = $(id);
    const current = [...select.options];
    if (options.length !== current.length || options.some(([v, label], i) => current[i].value !== v || current[i].textContent !== label)) {
      select.replaceChildren(...options.map(([v, label]) => new Option(label, v)));
    }
    select.value = value;
  }
  function drawCoverPicker() {
    const { date, scope, room, include, printed } = coverPacket;
    const rooms = coverRooms(), active = coverActiveRooms(), current = coverRoom(), at = rooms.indexOf(current);
    if (scope === 'all') coverPacket.current = current;
    const nights = App.coverContext.nights();
    const dates = date && !nights.includes(date) ? [...nights, date].sort() : nights;
    coverSelect('coverNight', dates.map(d => [d, nights.includes(d) ? App.coverContext.dateLabel(d) : App.coverContext.closedLabel(d)]), date);
    $('coverNight').disabled = !dates.length;
    $('coverScope').value = scope;
    $('coverRoomLabel').hidden = scope === 'all';
    const choices = room && !active.includes(room) ? [room, ...active] : active;
    coverSelect('coverRoom', choices.map(r => [r, r]), room);
    $('coverRoom').disabled = !choices.length;
    $('coverNavigation').hidden = rooms.length < 2;
    $('coverPrevious').disabled = at <= 0;
    $('coverNext').disabled = at >= rooms.length - 1;
    coverSelect('coverCurrent', rooms.map((r, i) => [r, 'Packet ' + (i + 1) + ' of ' + rooms.length + ' · ' + r + (printed.has(coverKey(r)) ? ' · Printed' : '')]), current);
    $('coverEveryLabel').hidden = rooms.length < 2;
    $('coverNotesLabel').textContent = 'Coaches notes, whole quarter (' + coverQuarter() + ')' +
      (rooms.length > 1 && !include.notesEvery ? ', once in the first packet' : '');
    $('coverPicker').querySelectorAll('[data-cover-include]').forEach(box => { box.checked = include[box.dataset.coverInclude]; });
    const emergency = rooms.filter(r => active.includes(r));
    $('coverEmergency').hidden = !emergency.length;
    $('coverEmergencyChoices').innerHTML = emergency.map(r => '<div><label><input type="checkbox" data-cover-emergency="' +
      esc(r) + '"' + (include.emergency.includes(r) ? ' checked' : '') + '> Emergency, medical and photos · ' + esc(r) +
      '</label><div' + (include.emergency.includes(r) ? '' : ' hidden') + '>Contact and medical details for ' + esc(r) + ' will print.</div></div>').join('');
    const status = !nights.includes(date) ? (date ? App.coverContext.closedLabel(date) + '. Choose a club night.' : 'No club nights on the calendar.') :
      !current ? 'No classes available.' : !active.includes(current) ? current + ' has no active children. Blank forms will print if selected.' : '';
    $('coverStatus').textContent = status;
    $('coverPicker').hidden = false;
  }
  const bundleContext = (packNight = '') => ({ master: App.master, settings: App.settings, calendar: App.calendar, rotation: App.rotation, season: App.season, today: App.today(),
    progressSheet: (p, bk) => App.sheets.html(p, bk), opts: { order: $('oOrderSel').value, group: $('oGroupSel').value, packNight,
      stripMargin: $('oStripMarginSel').value === '0in' ? '0in' : undefined,
      email: !$('oEmail').hidden && $('oEmailChk').checked } });      // email: only when the box is showing (a bundle with the volunteer list)
  function renderCover(b) {
    drawCoverPicker();
    $('dateBar').hidden = $('qWrap').hidden = true;
    $('report').innerHTML = coverNightValid() ? Reports.runBundle(bundleContext(), b, coverQuarter(), tagClassSheets) : '';
    setPageStyle();
    coverDraw = { packet: coverPacket, key: coverKey(coverRoom()),
      pages: printableSheets().map(sheet => [sheet.dataset.binderReport, sheet.dataset.blankForm, sheet.querySelector('h2')?.textContent]) };
  }
  function renderBundle(b) {
    ['oRoom', 'oGroup', 'oKid', 'calNote', 'oNoBook', 'oShowLessons', 'oBooks', 'oBlanks', 'oEmail', 'oStripMargin'].forEach(id => { $(id).hidden = true; });
    if (isCover()) return renderCover(b);
    // Bundle options come from the reports in it. Its quarter is independent of the app-wide quarter.
    const bundleOptions = new Set(b.items.flatMap(item => Reports.LIST.find(r => r.id === item.report)?.opts || []));
    const order = bundleOptions.has('order'), title = bundleOptions.has('title'), perClass = !!b.perClass && b !== binderSel;
    const pack = isNightPack(b), packNight = pack ? App.nextNight() : '';
    if (pack) {
      $('btnPackSlides').hidden = false;
      $('btnPackSlides').disabled = !App.season || !packNight;
      renderPackColoringSheets(packNight);
    }
    $('dateBar').hidden = !(order || title || bundleOptions.has('quarter') || bundleOptions.has('email')); $('oOrder').hidden = !order; $('tWrap').hidden = !title; $('oEmail').hidden = !bundleOptions.has('email');
    if (isClassPrint()) {
      if (!classPrint.quarter) classPrint.quarter = Reports.nextQuarter(App.calendar, App.today(), App.settings.quarter, App.season);
    } else if (!bundleQ) bundleQ = Reports.nextQuarter(App.calendar, reportToday(), App.settings.quarter, App.season);
    $('qWrap').hidden = !bundleOptions.has('quarter'); $('qLabel').textContent = 'Quarter to print'; syncQ();
    // A bundle marked perClass (the standard Class binder) takes its class from the Class picker, as its comment always said.
    $('oRoom').hidden = !perClass;
    if (perClass && App.master) { const rs = $('oRoomSel'), cur = isClassPrint() ? classPrint.room : rs.value, rl = Reports.roomsOf(Reports.kids(App.master)); rs.innerHTML = '<option value="">All classes</option>' + rl.map(r => '<option>' + esc(r) + '</option>').join(''); rs.value = rl.includes(cur) ? cur : ''; }
    if (isClassPrint() && !validClassPrint()) {
      $('oRoomSel').value = '';
      $('report').replaceChildren();
      return;
    }
    const items = bundleItems(b);
    $('bNote').textContent = pack ? (packNight ? 'Club night ' + packNight : 'Add a club night to make dated slides.') : reportOptionSummary();
    if (!App.master) { $('report').innerHTML = '<p class="status">Load a roster first.</p>'; return; }
    $('report').innerHTML = Reports.runBundle(bundleContext(packNight), Object.assign({}, b, { items }), printQuarter(), isClassPrint() ? tagClassSheets : undefined) || '<p class="status">This bundle has no reports. Add some on the Options tab.</p>';
    setPageStyle();
  }
  // The paper: the first sheet decides the page (so the printout does not start with a blank page, which a named page on the very first sheet causes); a sheet of the other orientation gets its own named page.
  function setPageStyle() {
    const sheets = [...document.querySelectorAll('#report .sheet:not(.emptysheet,.skip)')], first = sheets[0] && sheets[0].classList.contains('landscape') ? 'landscape' : 'portrait', other = first === 'landscape' ? 'portrait' : 'landscape';
    const isStrip = sheet => sheet.classList.contains('strips');
    const hasStrips = sheets.some(isStrip), stripMargin = $('oStripMarginSel').value;
    $('oStripMargin').hidden = !hasStrips;
    const customSize = hasStrips && ReportsSeason.stripPageSize(stripMargin);
    const firstStrips = customSize && isStrip(sheets[0]);
    const standardSheets = customSize ? sheets.filter(sheet => !isStrip(sheet)) : sheets;
    const firstNotes = sheets[0]?.classList.contains('notes');
    const notesPunch = sheets.some(x => x.classList.contains('punch') && x.classList.contains('notes'));
    const punchOn = o => standardSheets.some(x => x.classList.contains('punch') && x.classList.contains(o));
    const margin = o => {
      if (punchOn(o)) return notesPunch ? '0.3in 0.4in 0.3in 0.85in' : '0.5in 0.4in 0.5in 0.85in';
      if (firstNotes) return '0.25in';
      if (o === 'portrait') return '0.5in';
      return hasStrips && !customSize ? stripMargin : '0.4in';
    };
    const pageRule = (name, size, inset) => '@page' + (name ? ' ' + name : '') + ' { size: ' + size + '; margin: ' + inset + '; }';
    const sheetPage = (selector, name, size, inset) => '#report .sheet.' + selector + ' { page: ' + name + '; } ' + pageRule(name, size, inset);
    const stripSize = customSize && customSize.width + 'in ' + customSize.height + 'in';
    const namedPages = [];
    if (!firstNotes && sheets.some(x => x.classList.contains('notes'))) {
      namedPages.push(sheetPage('notes', 'pgnotes', 'portrait', notesPunch ? '0.3in 0.4in 0.3in 0.85in' : '0.25in'));
    }
    // When strips set the default, even ordinary sheets of the same orientation need a named page.
    const orientations = firstStrips ? [first, other] : [other];
    for (const orientation of orientations) {
      const usesOrientationPage = sheet => sheet.classList.contains(orientation) && (!customSize || firstNotes || !sheet.classList.contains('notes'));
      if (!standardSheets.some(usesOrientationPage)) continue;
      const suffix = customSize ? (firstNotes ? ':not(.strips)' : ':not(.strips,.notes)') : '';
      namedPages.push(sheetPage(orientation + suffix, 'pg' + orientation, orientation, margin(orientation)));
    }
    if (customSize && !firstStrips) namedPages.push(sheetPage('landscape.strips', 'pgstrips', stripSize, '0'));
    let st = document.getElementById('pageStyle');
    if (!st) { st = document.createElement('style'); st.id = 'pageStyle'; document.head.appendChild(st); }
    st.textContent = pageRule('', firstStrips ? stripSize : first, firstStrips ? '0' : margin(first)) + ' ' + namedPages.join(' ');
  }
  App.setPageStyle = setPageStyle;
  let bundleKey = '';
  // Reports made of one page per class (or child) say how many pages will print; "Choose pages" opens the list, and a page unticked there is left out of the printed PDF. The choice lasts until the report is redrawn.
  // A report of many pages (progress sheets for the whole club) says it is being drawn first, so a slow computer shows that something is happening.
  // N4: Progress sheets open on ONE class (the first, or the one chosen); All classes draws everyone behind a "Drawing N progress sheets..." pop-up (#busy). psAll remembers, for this visit, that everyone was asked for.
  let drawingBig = false, psAll = false, psAuto = false;      // psAuto: the class in the picker is Progress sheets' own default, not a choice
  const BIG_DRAW = 30;      // more sheets than this and the pop-up shows
  const psRooms = () => Reports.roomsOf(Reports.kids(App.master)).filter(r => Model.groupOf(r) !== 'Puggles');      // the classes that have progress sheets (Puggles have none)
  // The class the Progress sheets report will draw: the picker's class if it is listed, else everyone when asked for, else the first class. Counted before the draw so the pop-up and the picker agree.
  function effectiveRoom() { const cur = $('oRoomSel').value, rl = psRooms(); return rl.includes(cur) ? cur : (psAll ? '' : (rl[0] || '')); }
  const sheetCount = room => Reports.kids(App.master).filter(p => ['Cubbies', 'Sparks', 'T&T'].includes(Model.groupOf(Model.room(p))) && (!room || Model.room(p) === room)).length;
  function bigCount() {
    if (!App.master) return 0;
    const b = bundleOf();
    if (isClassPrint() && !validClassPrint()) return 0;
    if (!b) return sel.value === 'progressSheets' ? sheetCount(effectiveRoom()) : 0;
    return bundleItems(b).filter(i => i.report === 'progressSheets').reduce((s, i) =>
      s + (isCover() ? Reports.coverPageCount({ master: App.master, calendar: App.calendar, quarter: coverQuarter() }, i) : sheetCount(i.room || '')), 0);
  }
  function renderReport() {
    if (classPrint && !isClassPrint()) closeClassPrint(false);
    if (coverPrevious && !isCover()) closeCoverPacket('hide');
    if (isCover()) {
      coverDraw = coverLock = null;
      $('lockAsk').hidden = true;
      $('coverSummary').textContent = '';
      $('report').replaceChildren();
    }
    if (isClassPrint() || isCover()) {
      clearClassPages();
      $('btnPrint').disabled = true;
      if (isClassPrint() && !validClassPrint()) $('report').replaceChildren();
    }
    App.drawMyClassBar?.();
    if (App.reportHost.locationQuarter?.report !== sel.value) App.reportHost.locationQuarter = null;
    if (reportOptionsDialog.open) { reportOptionChanged(); return; }
    if (drawingBig) return;      // another change while it is being drawn: the drawing in progress picks up the pickers as they are now
    const n = bigCount();
    if (n > BIG_DRAW) { renderBigReport(n); return; }
    renderReportCore(); pagePick();
  }
  function renderBigReport(n) {
    drawingBig = true; $('pageSum').textContent = ''; $('btnReportOptions').disabled = true; const busy = $('busy');      // the old report stays on screen under the pop-up until the new one is drawn
    $('busyTxt').textContent = 'Drawing ' + n + ' progress sheets' + (bundleOf() ? ' for the binders' : '') + '…'; busy.showModal();
    const coverGeneration = isCover() ? coverPacket.gen : null;
    requestAnimationFrame(() => setTimeout(() => {
      if (coverGeneration !== null && coverGeneration !== App.coverContext.generation()) {
        drawingBig = false; $('btnReportOptions').disabled = false; busy.close();
        if (App.tab === 'reports') renderReport();
        return;
      }
      const t0 = performance.now();
      try { renderReportCore(); pagePick(); App.drawStats = { what: 'progress sheets', n, ms: Math.round(performance.now() - t0), at: Date.now() }; }
      finally { drawingBig = false; $('btnReportOptions').disabled = false; busy.close(); }      // always: Esc is blocked, so a throw must not leave the pop-up on screen
    }, 0));
  }
  $('busy').addEventListener('cancel', e => e.preventDefault());      // the draw is one synchronous block: it cannot be cancelled
  const printableSheets = () => [...$('report').querySelectorAll('.sheet:not(.emptysheet)')];
  let printAfterLock = null;
  function coverLabels(sheets) {
    const group = sheet => sheet.dataset.binderReport + ':' + sheet.dataset.blankForm;
    const totals = new Map(), seen = new Map();
    sheets.forEach(sheet => totals.set(group(sheet), (totals.get(group(sheet)) || 0) + 1));
    return sheets.map(sheet => {
      const { binderReport: id, binderRoom: room, blankForm } = sheet.dataset;
      const key = group(sheet), n = (seen.get(key) || 0) + 1, total = totals.get(key);
      seen.set(key, n);
      if (id === 'noteSheets') return 'Coaches notes, ' + coverQuarter() + ', page ' + n + ' of ' + total;
      const label = id === 'binderClass' ? 'Emergency, medical and photos' :
        (blankForm === 'true' ? 'Blank ' : '') + (id === 'attendance' ? 'attendance' : 'progress') + (blankForm === 'true' ? ' form' : ' sheet');
      return room + ' · ' + label.charAt(0).toUpperCase() + label.slice(1) + (total > 1 ? ' ' + n + ' of ' + total : '');
    });
  }
  function drawCoverPages(sheets, count) {
    const rooms = coverRooms(), room = coverRoom(), at = rooms.indexOf(room), quarter = coverQuarter();
    const context = { master: App.master, calendar: App.calendar, quarter };
    $('coverSummary').textContent = !coverNightValid() ? '' : rooms.map((r, i) => {
      const pages = r === room ? count : coverItems(r, i === 0).reduce((n, item) => n + Reports.coverPageCount(context, item), 0);
      return r + ' · ' + pages + (pages === 1 ? ' page' : ' pages') + (coverPacket.printed.has(coverKey(r)) ? ' · Printed' : '');
    }).join(' / ');
    if (!count) { clearClassPages(); return; }
    const labels = coverLabels(sheets);
    $('myClassPages').innerHTML = '<b>Included pages, packet ' + (at + 1) + ' of ' + rooms.length + ' · ' + esc(room) + '</b><ol>' +
      labels.filter((_, i) => !sheets[i].classList.contains('skip')).map(label => '<li>' + esc(label) + '</li>').join('') + '</ol>';
    $('myClassPages').hidden = false;
  }
  const coverPrintReady = () => isCover() && coverIsCurrent() && coverNightValid() && coverDraw?.packet === coverPacket &&
    coverDraw.key === coverKey(coverRoom()) && !$('myClassPages').hidden && !$('btnPrint').disabled;
  function invokePrint() {
    if (isCover()) {
      if (!coverPrintReady()) return;
      coverPacket.printed.add(coverKey(coverRoom()));
      drawCoverPicker();
      const sheets = printableSheets();
      drawCoverPages(sheets, sheets.filter(s => !s.classList.contains('skip')).length);
    }
    window.print();
  }
  function pagePick() {
    const sheets = printableSheets(), selection = printAfterLock;
    printAfterLock = null;
    const matches = selection && (selection.cover
      ? isCover() && coverIsCurrent() && coverDraw?.packet === selection.cover.packet &&
        coverDraw.key === selection.cover.key && JSON.stringify(coverDraw.pages) === JSON.stringify(selection.cover.pages)
      : !isCover());
    if (matches) {
      const skips = selection.skips || selection;
      sheets.forEach((sheet, i) => sheet.classList.toggle('skip', !!skips[i]));
      setPageStyle();
    }
    const count = sheets.filter(sheet => !sheet.classList.contains('skip')).length;
    $('pageSum').textContent = !sheets.length ? 'No pages' : 'Pages to print: ' + (count === sheets.length ? 'all ' + count : count + ' of ' + sheets.length);
    if (isCover()) drawCoverPages(sheets, count);
    else if (isClassPrint() && count) {
      const included = sheets.filter(sheet => !sheet.classList.contains('skip'));
      const totals = {}, seen = {};
      included.forEach(sheet => { const id = sheet.dataset.binderReport; totals[id] = (totals[id] || 0) + 1; });
      $('myClassPages').innerHTML = '<b>Included Class binder pages</b><ol>' + included.map(sheet => {
        const id = sheet.dataset.binderReport;
        seen[id] = (seen[id] || 0) + 1;
        return '<li>' + classPrintLabels[id] + (totals[id] > 1 ? ' ' + seen[id] : '') + '</li>';
      }).join('') + '</ol>';
      $('myClassPages').hidden = false;
    } else clearClassPages();
    App.drawMyClassBar?.();
    $('btnPrint').disabled = !count;
    $('btnPrint').title = count ? '' : 'No pages selected to print.';
    if (matches && count) {
      const drawn = coverDraw;
      setTimeout(() => {
        if (selection.cover) {
          if (drawn !== coverDraw || !coverPrintReady() ||
            printableSheets().some((sheet, i) => sheet.classList.contains('skip') !== selection.skips[i])) return;
        } else if (isCover()) return;
        invokePrint();
      }, 0);
    }
  }
  function reportOptionSummary() {
    const group = $('oGroupSel'), room = $('oRoomSel'), kid = $('oKidSel');
    const books = $('oBooksSel').value;
    return [
      !$('qWrap').hidden && (bundleOf() ? printQuarter() : reportQuarter()),
      !$('oShowLessons').hidden && $('oShowLessonsChk').checked && 'Lessons shown',
      !$('oRoom').hidden && (room.value || (!$('oBooks').hidden && 'All classes')),
      $('oRoom').hidden || !room.value ? !$('oGroup').hidden && group.selectedOptions[0]?.textContent : '',
      !$('oKid').hidden && kid.value && kid.selectedOptions[0]?.textContent.split(' — ').pop(),
      !$('oBooks').hidden && (books === 'blank' ? 'Blank sheets' : books === 'all' ? 'Every book started' : '')
    ].filter(value => !!value).join(' · ');
  }
  function showReportPages() {
    const sheets = printableSheets(), panel = $('reportPageOptions');
    if (!sheets.length) { panel.textContent = 'No pages to print.'; return; }
    if (sheets.length === 1 && !isCover()) { panel.textContent = '1 page to print.'; return; }
    const labels = isCover() ? coverLabels(sheets) : sheets.map(sheet => sheet.querySelector('h2')?.textContent);
    panel.innerHTML = '<fieldset><legend>Choose pages</legend><div class="bar"><button type="button" id="pgAll">Select all</button> <button type="button" id="pgNone">Select none</button> <span id="pgCount" class="status"></span></div>' +
      '<div class="pglist">' + sheets.map((sheet, i) => '<label><input type="checkbox" data-pg="' + i + '"' + (sheet.classList.contains('skip') ? '' : ' checked') + '> ' + esc(labels[i] || 'Page ' + (i + 1)) + '</label>').join('') + '</div></fieldset>';
    const boxes = [...panel.querySelectorAll('input[data-pg]')];
    const count = () => { $('pgCount').textContent = boxes.filter(box => box.checked).length + ' of ' + boxes.length + ' selected'; };
    const select = checked => { boxes.forEach(box => { box.checked = checked; }); count(); };
    panel.onchange = count;
    $('pgAll').onclick = () => select(true);
    $('pgNone').onclick = () => select(false);
    count();
  }
  function reportOptionChanged() {
    if (!reportOptionsDialog.open) { renderReport(); return; }
    reportFiltersChanged = true;
    if (isClassPrint() || isCover()) { clearClassPages(); $('btnPrint').disabled = true; }
    const bundle = bundleOf();
    if (!bundle) configureReportControls(Reports.LIST.find(r => r.id === sel.value) || Reports.LIST[0]);
    $('reportOptionsNote').textContent = 'Click Update to show these changes here, or Close to show them and leave Options.';
  }
  // Update: show the changes now and keep Options open (the page list is redrawn), so the user does not have to close and reopen it.
  function updateReportOptions() {
    if (!reportOptionsDialog.open) return;
    const title = $('sClub').value;
    reportOptionsDialog.close();
    if (reportFiltersChanged) {
      if (!$('tWrap').hidden && title !== previousReportTitle) App.reportHost.setClubTitle(title.trim() && title.trim() !== App.reportHost.autoClub() ? title : '');
      reportFiltersChanged = false;
      renderReport();
    }
    previousReportTitle = $('sClub').value;
    showReportPages();
    reportOptionsDialog.showModal();
    $('reportOptionsNote').textContent = 'Shown. Change more options, then click Update or Close.';
  }
  function closeReportOptions() {
    if (!reportOptionsDialog.open) return;
    const title = $('sClub').value;
    reportOptionsDialog.close();
    if (reportFiltersChanged) {
      if (!$('tWrap').hidden && title !== previousReportTitle) {
        App.reportHost.setClubTitle(title.trim() && title.trim() !== App.reportHost.autoClub() ? title : '');
      }
      renderReport();
      return;
    }
    const sheets = printableSheets();
    reportOptionsDialog.querySelectorAll('input[data-pg]').forEach(box => {
      sheets[+box.dataset.pg]?.classList.toggle('skip', !box.checked);
    });
    setPageStyle();
    pagePick();
  }
  $('btnReportOptions').addEventListener('click', () => {
    reportFiltersChanged = false;
    previousReportTitle = $('sClub').value;
    showReportPages();
    reportOptionsDialog.showModal();
    reportOptionsDialog.scrollTop = 0;
  });
  $('pgDone').addEventListener('click', closeReportOptions);
  $('pgUpdate').addEventListener('click', updateReportOptions);
  $('oShowLessonsChk').addEventListener('change', () => reportOptionChanged());
  reportOptionsDialog.addEventListener('cancel', e => { e.preventDefault(); closeReportOptions(); });

  // Classes for the hand-out strips: a tick box per class in the Group picker's group (All groups: every class). Ticks carry over when the group changes.
  function classBoxes() { return [...$('oClassList').querySelectorAll('input:checked')].map(x => x.value); }
  function drawClassBoxes(ticked) {
    if (!App.master) return;
    const box = $('oClassList'), g = $('oGroupSel').value, cur = ticked || classBoxes();
    const rooms = Reports.roomsOf(Reports.kids(App.master)).filter(r => !g || Model.groupOf(r) === g);
    box.innerHTML = rooms.map(r => '<label><input type="checkbox" value="' + esc(r) + '"' + (cur.includes(r) ? ' checked' : '') + '> ' + esc(r) + '</label>').join('') || '<span class="status">No classes</span>';
  }
  function configureReportControls(def) {
    const o = def.opts || [];
    const strips = def.id === 'handOut';      // hand-out strips take several classes at once (the Classes boxes); the single Class picker is for the other reports
    $('oRoom').hidden = !o.includes('room') || strips; $('oClasses').hidden = !strips; if (strips) drawClassBoxes();
    // A report with groupAll (Awards to hand out) has an "All groups" choice in the Group picker; a report without it never sees that choice.
    const gsel0 = $('oGroupSel'), allOpt = [...gsel0.options].find(x => x.value === '');
    if (o.includes('groupAll') && !allOpt) gsel0.insertBefore(new Option('All groups', ''), gsel0.firstChild); else if (!o.includes('groupAll') && allOpt) { const was = gsel0.value === ''; allOpt.remove(); if (was) gsel0.value = 'Sparks'; }
    const blank = o.includes('books') && $('oBooksSel').value === 'blank';
    $('oGroup').hidden = !(o.includes('group') || o.includes('groupAll')); $('oKid').hidden = !o.includes('kid') || blank; $('oBooks').hidden = !o.includes('books'); $('oBlanks').hidden = !blank;
    $('dateBar').hidden = !(o.includes('order') || o.includes('title') || o.includes('noBook') || o.includes('lessons') || o.includes('email')); $('oNoBook').hidden = !o.includes('noBook'); $('oShowLessons').hidden = !o.includes('lessons'); $('oEmail').hidden = !o.includes('email');
    $('qWrap').hidden = $('calNote').hidden = !o.includes('quarter'); $('oOrder').hidden = !o.includes('order'); $('tWrap').hidden = !o.includes('title');
    const nights = Calendar.nights(App.calendar, reportQuarter()).length;
    $('calNote').textContent = App.calendar.length ? nights + ' club nights in ' + reportQuarter() + ' from the calendar' : '';
    if (!App.master) return;
    const rs = $('oRoomSel'), cur = psAuto && def.id !== 'progressSheets' ? '' : rs.value;      // the class Progress sheets chose by itself is not carried to another report
    // A report with a Group picker lists only that group's rooms in the Room picker (an old choice from another group is dropped).
    const gsel = $('oGroupSel').value, rl = Reports.roomsOf(Reports.kids(App.master)).filter(r => (!(o.includes('group') || (o.includes('groupAll') && gsel !== '')) || Model.groupOf(r) === gsel) && !(def.id === 'progressSheets' && Model.groupOf(r) === 'Puggles'));      // Puggles have no progress sheets
    rs.innerHTML = '<option value="">All classes</option>' + rl.map(r => '<option>' + esc(r) + '</option>').join(''); rs.value = rl.includes(cur) ? cur : (def.id === 'progressSheets' && !psAll ? (rl[0] || '') : '');
    psAuto = def.id === 'progressSheets' && (psAuto || !rl.includes(cur)) && !psAll && rs.value !== '';
    const ks = $('oKidSel'), kcur = ks.value;
    ks.innerHTML = '<option value="">Everyone in the ' + (rs.value && o.includes('room') ? 'class' : 'group') + '</option>' + App.master.people.filter(p => Model.isActive(p) && Model.isClubber(p) && ((!o.includes('group') && (!o.includes('groupAll') || !gsel)) || Model.groupOf(Model.room(p)) === $('oGroupSel').value) && (!rs.value || !o.includes('room') || Model.room(p) === rs.value))
      .sort(Model.byRoomThenName).map(p => '<option value="' + esc(p[X.ID]) + '">' + esc(Model.room(p) + ' \u2014 ' + Model.fullName(p)) + '</option>').join(''); ks.value = [...ks.options].some(opt => opt.value === kcur) ? kcur : '';
  }
  function renderReportCore() {
    $('btnPackSlides').hidden = true;
    $('packColoringSheets').hidden = true;
    syncQ();
    rsub = subOf(sel.value); if (!isClassPrint() && !isCover()) lastIn[rsub] = sel.value; applySub();      // the group follows the report (a report chosen from elsewhere, such as the To do page, opens in its own group)
    const bk = Reports.bundlesOf(App.season).map(b => b.name).join('|') + '|' + (binderSel ? binderSel.name : ''); if (bk !== bundleKey) { bundleKey = bk; fillReportSel(); }      // another file, or the bundles were edited on Options
    $('bNote').textContent = ''; $('qLabel').textContent = 'Quarter'; const bundle = bundleOf();
    if (bundle) return renderBundle(bundle);
    const def = Reports.LIST.find(r => r.id === sel.value) || Reports.LIST[0], o = def.opts || [];
    configureReportControls(def);
    $('bNote').textContent = reportOptionSummary();
    if (!App.master && def.requiresRoster !== false) { $('report').innerHTML = '<p class="status">Load a roster first.</p>'; return; }
    const rs = $('oRoomSel'), ks = $('oKidSel');
    const html = def.render({ master: App.master, settings: Object.assign({}, App.settings, { quarter: reportQuarter() }), calendar: App.calendar, rotation: App.rotation, season: App.season, today: App.today(), progressSheet: (p, book) => App.sheets.html(p, book), opts: { room: sel.value === 'handOut' ? '' : rs.value, rooms: sel.value === 'handOut' ? classBoxes() : [], stripMargin: $('oStripMarginSel').value, order: $('oOrderSel').value, group: $('oGroupSel').value, kid: ks.value, books: o.includes('books') ? $('oBooksSel').value : '', blanks: o.includes('books') && $('oBooksSel').value === 'blank' ? Math.max(1, Math.min(20, parseInt($('oBlanksNum').value, 10) || 3)) : 0, noBook: o.includes('noBook') && $('oNoBookChk').checked, lessons: o.includes('lessons') && $('oShowLessonsChk').checked, email: o.includes('email') && $('oEmailChk').checked } });      // the night only counts for reports that show the Night box
    // Contact and medical details come from the last Planning Center export; say how old it is.
    $('report').innerHTML = ['binderClass', 'binderAll', 'volunteers', 'photos'].includes(def.id) && App.master && App.master.pcAsOf ?
      html.replace(/<\/h2>/g, '</h2><p class="sub asof">Planning Center data as of ' + esc(App.master.pcAsOf) + '</p>') : html;
    setPageStyle();
  }
  // Location codes restore report filters in this view only. Do not apply global quarter overrides.
  const locationReportFilters = [
    ['group', 'oGroup', 'oGroupSel'], ['room', 'oRoom', 'oRoomSel'], ['order', 'oOrder', 'oOrderSel'],
    ['books', 'oBooks', 'oBooksSel'], ['blanks', 'oBlanks', 'oBlanksNum'], ['noBook', 'oNoBook', 'oNoBookChk'],
    ['lessons', 'oShowLessons', 'oShowLessonsChk'], ['email', 'oEmail', 'oEmailChk']
  ];
  App.locationViews.reports = {
    ready: () => drawingBig ? new Promise(resolve => $('busy').addEventListener('close', resolve, { once: true })) : null,
    get() {
      if (bundleOf()) return { bundle: 'active' };
      const view = { report: sel.value };
      if (!$('qWrap').hidden) view.quarter = reportQuarter();
      locationReportFilters.forEach(([key, wrap, id]) => {
        if ($(wrap).hidden) return;
        const input = $(id);
        view[key] = input.type === 'checkbox' ? (input.checked ? 'yes' : 'no') : input.value || 'all';
      });
      // A selected child is not a view value: it is the code's subject (N97), read in app-flagmode.js.
      return view;
    },
    open(view, subjectId) {
      const def = Reports.LIST.find(r => r.id === view.report && !r.hidden);
      if (!def || ![...sel.options].some(o => o.value === def.id)) return Object.keys(view);
      closeClassPrint(false);
      closeCoverPacket('hide');
      sel.value = def.id;
      App.reportHost.locationQuarter = null;
      $('oKidSel').value = '';
      configureReportControls(def);
      const skipped = [];
      if (view.quarter && !$('qWrap').hidden) App.reportHost.locationQuarter = { report: def.id, quarter: view.quarter };
      else if (view.quarter) skipped.push('quarter');
      locationReportFilters.forEach(([key, wrap, id]) => {
        if (!view[key]) return;
        const input = $(id), val = ['room', 'group'].includes(key) && view[key] === 'all' ? '' : view[key];
        if ($(wrap).hidden || (input.tagName === 'SELECT' && ![...input.options].some(o => o.value === val))) {
          skipped.push(key === 'room' ? 'class' : key); return;
        }
        if (input.type === 'checkbox') input.checked = val === 'yes'; else input.value = val;
        if (key === 'books' || key === 'group') configureReportControls(def);
      });
      // N97: the code's subject is the child in the picker (roster key found from the UUID in app-flagmode.js).
      if (subjectId) {
        if (!$('oKid').hidden && [...$('oKidSel').options].some(o => o.value === subjectId)) $('oKidSel').value = subjectId;
        else skipped.push('child');
      }
      renderReport();
      return skipped;
    }
  };

  App.reportOptions = o => {
    const def = Reports.LIST.find(r => r.id === sel.value) || Reports.LIST[0];
    configureReportControls(def);
    const g = $('oGroupSel'), rs = $('oRoomSel'), ks = $('oKidSel');
    if (o.books) $('oBooksSel').value = o.books;
    if ('group' in o && [...g.options].some(x => x.value === o.group)) g.value = o.group;
    if (sel.value === 'progressSheets') { psAll = !o.room; psAuto = false; }
    configureReportControls(def);
    rs.value = o.room || '';
    if (sel.value === 'handOut') drawClassBoxes(o.room ? [o.room] : []);
    configureReportControls(def);
    ks.value = o.kid || '';
    renderReport();
  };
  function closeCoverPacket(reason) {
    if (reason !== 'hide') coverPacket = null;
    if (!coverPrevious) return;
    const saved = coverPrevious, active = isCover();
    coverPrevious = coverDraw = coverLock = null;
    printAfterLock = null;
    if (active) {
      sel.value = saved.report;
      App.reportHost.locationQuarter = saved.quarter;
    }
    fillReportSel();
    $('coverPicker').hidden = $('lockAsk').hidden = true;
    $('report').replaceChildren();
    clearClassPages();
    $('myClassPages').setAttribute('aria-label', 'Included Class binder pages');
    $('btnPrint').disabled = true;
    if (reason === 'done' && App.tab === 'reports') renderReport();
  }
  App.closeCoverPacket = closeCoverPacket;
  App.isCoverPacketOpen = isCover;
  App.hasCoverPacket = coverIsCurrent;
  App.openCoverPacket = ({ room, date } = {}, gen = App.coverContext.generation()) => {
    const currentFile = () => gen === App.coverContext.generation();
    if (!App.season || !currentFile()) return;
    if (!App.resolveDraft(() => App.openCoverPacket({ room, date }, gen), currentFile)) return;
    if (isCover()) return;
    closeClassPrint(false);
    const kept = App.myClass?.get(), tonight = App.tonightStrip?.();
    if (!coverIsCurrent() || (!room && !date)) {
      const chosenRoom = room || kept?.room || coverActiveRooms()[0] || '';
      const nights = App.coverContext.nights();
      const seed = [tonight?.date, kept?.date].find(night => nights.includes(night));
      coverPacket = { gen, date: date || seed || App.coverContext.next(nights),
        scope: 'one', room: chosenRoom, current: '',
        include: { notes: true, notesEvery: false, attendance: true, progress: true, emergency: [] },
        printed: new Set() };
      $('coverEmergency').open = false;
    }
    coverPrevious = { report: sel.value, quarter: App.reportHost.locationQuarter };
    fillReportSel();
    sel.value = coverId;
    $('myClassPages').setAttribute('aria-label', 'Included packet pages');
    reportShowTab('reports');
  };
  $('btnCoverPacket').addEventListener('click', () => App.openCoverPacket());
  $('coverPicker').addEventListener('change', e => {
    if (!isCover() || !coverIsCurrent()) return;
    const input = e.target, { coverInclude, coverEmergency } = input.dataset;
    const key = { coverNight: 'date', coverScope: 'scope', coverRoom: 'room', coverCurrent: 'current' }[input.id];
    if (key) coverPacket[key] = input.value;
    if (coverInclude) coverPacket.include[coverInclude] = input.checked;
    if (coverEmergency) {
      const selected = coverPacket.include.emergency.filter(room => room !== coverEmergency);
      if (input.checked) selected.push(coverEmergency);
      coverPacket.include.emergency = selected;
    }
    const emergencyFocused = coverEmergency && document.activeElement === input;
    renderReport();
    if (emergencyFocused) [...$('coverEmergencyChoices').querySelectorAll('input')].find(box => box.dataset.coverEmergency === coverEmergency)?.focus();
  });
  $('coverPicker').addEventListener('click', e => {
    if (!isCover() || !coverIsCurrent()) return;
    if (e.target.id === 'coverDone') closeCoverPacket('done');
    if (e.target.id === 'coverPrevious' || e.target.id === 'coverNext') {
      const rooms = coverRooms(), step = e.target.id === 'coverPrevious' ? -1 : 1;
      const room = rooms[rooms.indexOf(coverRoom()) + step];
      if (room) { coverPacket.current = room; renderReport(); }
    }
  });
  function closeClassPrint(redraw = true) {
    if (!classPrint) return;
    const saved = classPrint, active = isClassPrint();
    classPrint = null;
    if (active) sel.value = saved.report;
    fillReportSel();
    $('oRoomSel').replaceChildren(new Option(saved.previousRoom, saved.previousRoom));
    App.reportHost.locationQuarter = saved.locationQuarter;
    clearClassPages();
    $('report').replaceChildren();
    $('btnPrint').disabled = true;
    $('lockAsk').hidden = true;
    printAfterLock = null;
    if (redraw && App.tab === 'reports') renderReport();
  }
  App.closeClassPrint = closeClassPrint;
  App.openClassPrint = room => {
    const current = App.myClass?.get();
    if (!current || current.missing || current.room !== room) return;
    closeCoverPacket('hide');
    if (!classPrint) classPrint = { report: sel.value, previousRoom: $('oRoomSel').value,
      locationQuarter: App.reportHost.locationQuarter, quarter: '' };
    classPrint.room = room;
    fillReportSel();
    sel.value = classPrintId;
    reportShowTab('reports');
  };
  App.showReport = id => { sel.value = id; reportShowTab('reports'); };
  $('oRoomSel').addEventListener('change', () => {
    const room = $('oRoomSel').value;
    App.syncMyClassRoom?.(room);
    if (isClassPrint()) { classPrint.room = room; return; }
    psAuto = false;
    if (sel.value === 'progressSheets') psAll = room === '';
  });
  $('oGroupSel').addEventListener('change', () => { $('oKidSel').value = ''; $('oRoomSel').value = ''; });
  sel.addEventListener('change', renderReport);
  $('oClassList').addEventListener('change', reportOptionChanged);
  $('oGroupSel').addEventListener('change', () => { if (sel.value === 'handOut') drawClassBoxes(); });
  ['oNoBookChk', 'oEmailChk', 'oStripMarginSel', 'oRoomSel', 'oOrderSel', 'oGroupSel', 'oKidSel', 'oBooksSel', 'oBlanksNum'].forEach(id => $(id).addEventListener('change', reportOptionChanged));
  // A group button shows that group's reports: the one used last in it, or its first.
  $('rSubs').addEventListener('click', e => {
    const b = e.target.closest('button[data-rsub]'); if (!b) return;
    const k = b.dataset.rsub, opts = [...sel.options].filter(o => o.value !== coverId && subOf(o.value) === k), pick = opts.find(o => o.value === lastIn[k]) || opts[0];
    if (pick) sel.value = pick.value; rsub = k; renderReport();
  });

  function syncQ() { const cur = bundleOf() ? printQuarter() : reportQuarter(); document.querySelectorAll('#qWrap button[data-q]').forEach(b => { const on = b.dataset.q === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
  $('qWrap').addEventListener('click', e => { const b = e.target.closest('button[data-q]'); if (!b) return; if (bundleOf()) { if (isClassPrint()) classPrint.quarter = b.dataset.q; else bundleQ = b.dataset.q; syncQ(); reportOptionChanged(); return; } const q = $('sQuarter'); q.value = b.dataset.q; q.dispatchEvent(new Event('input', { bubbles: true })); syncQ(); });
  $('sQuarter').addEventListener('input', e => { const q = e.target.value.trim().toUpperCase(); if (/^Q[1-4]$/.test(q)) { App.reportHost.setQuarter(q); reportOptionChanged(); App.reportHost.renderRoster(); } });

  // typing a different title keeps it; clearing it (or typing the automatic one) goes back to following the season
  $('sClub').addEventListener('input', e => { if (reportOptionsDialog.open) { reportOptionChanged(); return; } const v = e.target.value.trim(); App.reportHost.setClubTitle(v && v !== App.reportHost.autoClub() ? e.target.value : ''); renderReport(); });
  $('sClub').addEventListener('change', e => { if (!reportOptionsDialog.open && !App.settings.clubCustom) e.target.value = App.reportHost.autoClub(); });
  // The binder pages (attendance sheets, team lists) are printed shortly before a quarter starts, which is when it should lock. Printing one for a quarter that is not locked asks first; it never locks silently.
  let lockQ = '';
  $('btnPrint').addEventListener('click', () => {
    if (isCover() && !coverPrintReady()) return;
    if (isClassPrint() && (!validClassPrint() || $('myClassPages').hidden)) return;
    const b = bundleOf(), q = b ? printQuarter() : reportQuarter(); lockQ = q;
    const TEAM_PAGES = ['attendance', 'teams', 'binderTeams'], binder = b ? (b.items || []).some(i => TEAM_PAGES.includes(i.report)) : TEAM_PAGES.includes(sel.value);      // pages that depend on a quarter's colors, the coaches' team list too
    if (App.season && binder && Teams.QUARTERS.includes(q) && TeamPlan.stateOf(App.season, App.calendar, q, App.today()) !== 'locked') {
      $('lockAskBody').innerHTML = '<h3>Lock ' + esc(q) + ' now?</h3><p>' + esc(q) + ' is not locked yet. Locking makes its team colors final, so the pages you print now match what is played. You can unlock it again on the Color teams tab.</p>' +
        '<div class="dlgbtns"><button type="button" id="lockAskCancel">Cancel</button><button type="button" id="lockAskPrint">Print without locking</button><button type="button" id="lockAskLock" class="primary">Lock and print</button></div>';
      coverLock = isCover() ? coverDraw : null;
      $('lockAsk').hidden = false; return;
    }
    invokePrint();
  });
  $('lockAsk').addEventListener('click', e => {
    const id = e.target.id; if ($('lockAsk').hidden || !id || !/^lockAsk(Cancel|Print|Lock)$/.test(id)) return;
    $('lockAsk').hidden = true;
    if (isCover() && (coverLock !== coverDraw || !coverPrintReady())) return;
    coverLock = null;
    if (id === 'lockAskLock') {
      const skips = printableSheets().map(sheet => sheet.classList.contains('skip'));
      printAfterLock = isCover() ? { cover: coverDraw, skips } : skips;
      TeamPlan.lock(App.season, lockQ || App.settings.quarter, App.today()); App.touch(); App.refresh();
    } else if (id === 'lockAskPrint') invokePrint();
  });

  // Print class binders: a quick pick (a saved bundle: Class binder, Coaches binder, Quarterly Printables, the club's own) sets the pages that go in; the pages can be adjusted; the classes are ticked (none = the whole club in one set).
  // "Show binders" makes the choice a selection of the report list ("Your binders"), drawn like any bundle: the bundle quarter, the lock question and the page choice all work on it.
  const BINDER_CLASS_PARTS = [['attendance', 'Attendance sheet'], ['binderClass', 'Roster with medical and contact (each class)'], ['volunteers', 'Volunteer contact list (a copy in each class binder)'], ['progressSheets', 'Progress sheet for each child (none for Puggles)']];
  const BINDER_COACHES_PARTS = [['binderAll', 'Coaches: emergency, medical, photos, color team (print once)'], ['binderTeams', 'Color teams by group and color'], ['teams', 'Color teams list (Sparks, T&T)'], ['noteSheets', 'Coaches notes sheet: the whole quarter on one page (once)'], ['clubCalendar', 'Club calendar (print once)']];
  const BINDER_PARTS = BINDER_CLASS_PARTS.concat(BINDER_COACHES_PARTS);
  const BINDER_PER_CLASS = ['attendance', 'binderClass', 'volunteers', 'progressSheets'];      // pages made once per class when classes are ticked
  const binderItems = (parts, classes, blanks) => {
    const per = BINDER_PER_CLASS.filter(k => parts.includes(k)), items = [], withBlanks = (k, it) => k === 'progressSheets' && blanks > 0 ? Object.assign(it, { blanks }) : it;      // N57: blank progress sheets after each class's own
    if (classes.length) classes.forEach(room => per.forEach(k => { if (k === 'progressSheets' && Model.groupOf(room) === 'Puggles') return; items.push(withBlanks(k, { report: k, room: k === 'volunteers' ? '' : room })); }));      // Puggles have no progress sheets
    else per.forEach(k => items.push(withBlanks(k, { report: k })));
    BINDER_PARTS.map(x => x[0]).filter(k => !BINDER_PER_CLASS.includes(k) && parts.includes(k)).forEach(k => items.push({ report: k }));
    return items;
  };
  const partsOfBundle = b => BINDER_PARTS.map(x => x[0]).filter(k => (b.items || []).some(i => i.report === k));
  const fixedBundle = b => !!b && (b.items || []).some(i => i.room || i.group);      // a club's own bundle that names classes prints exactly as saved
  $('btnBinders').addEventListener('click', () => {
    closeReportOptions();
    if (!App.master) return App.ask.alert('Open a data file first: the binders are made from its people.');
    const dl = $('dlg'), bundles = Reports.bundlesOf(App.season), rooms = Reports.roomsOf(Reports.kids(App.master));
    if (!binderPrefs) { const q = Math.max(0, bundles.findIndex(b => b.perClass)); binderPrefs = { quick: String(q), parts: partsOfBundle(bundles[q] || { items: [] }), classes: [] }; }
    const pr = binderPrefs; if (pr.quick !== '' && !bundles[+pr.quick]) pr.quick = '';
    dl.innerHTML = '<h3 style="margin-top:0">Print class binders</h3><p class="status">Pick a quick pick, change the pages if you want, and tick the classes. Nothing prints until you press Print on the Reports tab.</p>' +
      '<fieldset class="addgrp bindquick"><legend>1. Quick pick</legend><label>Pages for <select id="bindQuick">' + bundles.map((b, i) => '<option value="' + i + '"' + (pr.quick === String(i) ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('') + '<option value=""' + (pr.quick === '' ? ' selected' : '') + '>Custom: the pages I tick below</option></select></label> <span class="status" id="bindQuickNote"></span></fieldset>' +
      '<fieldset class="addgrp bindopt"><legend>2. Pages in each class binder</legend>' + BINDER_CLASS_PARTS.map(([k, l]) => '<label class="pf chk"><input type="checkbox" data-part="' + k + '"' + (k === 'progressSheets' ? ' id="bindSheets"' : '') + (pr.parts.includes(k) ? ' checked' : '') + '> ' + esc(l) + '</label>').join('') + '<label class="pf">Blank progress sheets after each class\'s sheets <input type="number" id="bindBlanks" min="0" max="20" value="' + (pr.blanks === undefined ? 3 : pr.blanks) + '" style="width:4em"> <span class="status">(0 for none; a new child already has a sheet to start)</span></label></fieldset>' +
      '<fieldset class="addgrp bindopt"><legend>2b. Coaches pages (print once for the whole club)</legend>' + BINDER_COACHES_PARTS.map(([k, l]) => '<label class="pf chk"><input type="checkbox" data-part="' + k + '"' + (pr.parts.includes(k) ? ' checked' : '') + '> ' + esc(l) + '</label>').join('') + '</fieldset>' +
      '<fieldset class="addgrp bindpick"><legend>3. Classes to print</legend><p class="bar" style="margin:0 0 4px"><button type="button" id="bindAll">Select all</button><button type="button" id="bindNone">Select none</button><span class="status" id="bindCount"></span></p>' +
      '<p class="status" style="margin:4px 0 4px">Leave all unticked to print the whole club in one set (the Coaches binder works this way).</p>' +
      rooms.map((c, i) => '<label class="pf chk"><input type="checkbox" data-bind="' + i + '" data-room="' + esc(c) + '"' + (pr.classes.includes(c) ? ' checked' : '') + '> ' + esc(c) + '</label>').join('') + '</fieldset>' +
      '<div class="dlgbtns"><button id="bindCancel">Cancel</button><button id="bindGo" class="primary">Show binders</button></div>';
    dl.showModal();
    const picks = () => [...dl.querySelectorAll('input[data-bind]')], partBoxes = () => [...dl.querySelectorAll('input[data-part]')], quick = () => $('bindQuick').value;
    const count = () => {
      const b = quick() === '' ? null : bundles[+quick()], pack = isNightPack(b);
      dl.querySelectorAll('.bindopt,.bindpick').forEach(box => { box.hidden = !!pack; });
      $('bindGo').textContent = pack ? 'Show club night pack' : 'Show binders';
      $('bindCount').textContent = picks().filter(i => i.checked).length + ' of ' + picks().length + ' selected';
      $('bindQuickNote').textContent = pack ? 'Print the pack or open slide images from Reports.' : fixedBundle(b) ? 'This one prints its saved classes as they are.' : b && b.perClass ? 'Tick the classes below.' : '';
    };
    $('bindQuick').onchange = () => {
      const b = bundles[+quick()];
      if (b) {
        const keep = partsOfBundle(b);
        partBoxes().forEach(c => { c.checked = keep.includes(c.dataset.part); });
        if (b.name === 'Quarterly Printables') picks().forEach(i => { i.checked = true; });
        else if (b.name === 'Coaches binder') picks().forEach(i => { i.checked = false; });
      }
      count();
    };
    $('bindAll').onclick = () => { picks().forEach(i => { i.checked = true; }); count(); }; $('bindNone').onclick = () => { picks().forEach(i => { i.checked = false; }); count(); };
    const onChange = e => { const t = e.target.closest && e.target.closest('input'); if (!t) return; if (t.dataset.part) $('bindQuick').value = ''; count(); };      // the shared #dlg keeps no handler of this pop-up once it closes
    dl.addEventListener('change', onChange); dl.addEventListener('close', () => dl.removeEventListener('change', onChange), { once: true });      // changing a page makes it a custom choice
    count(); $('bindCancel').onclick = () => dl.close();
    $('bindGo').onclick = () => {
      const q = quick(), b = q === '' ? null : bundles[+q], parts = partBoxes().filter(c => c.checked).map(c => c.dataset.part), classes = picks().filter(i => i.checked).map(i => i.dataset.room);
      const blanks = Math.max(0, Math.min(20, parseInt($('bindBlanks').value, 10) || 0)); binderPrefs = { quick: q, parts, classes, blanks };
      if (isNightPack(b)) { dl.close(); App.showReport('bundle:' + q); return; }
      let items, name;
      if (fixedBundle(b)) { items = (b.items || []).slice(); name = b.name; }
      else {
        if (!parts.length) return App.ask.alert('Tick at least one page to put in the binders.');
        if (b && b.perClass && !classes.length) return App.ask.alert('Tick at least one class for the ' + b.name + '.');
        items = binderItems(parts, classes, blanks); name = (b ? b.name : 'Custom binders') + (classes.length ? ': ' + classes.join(', ') : '');
      }
      binderSel = { name, items }; dl.close(); bundleKey = ''; App.showTab('reports'); fillReportSel(); sel.value = 'bundle:picked'; rsub = 'binders'; applySub(); renderReport();      // it is the selected report now (B3: the paper and the page choice follow it)
    };
  });

  App.reportCtl = { render: renderReport, syncQuarter: syncQ, coverKept: () => !!coverPacket };
})();

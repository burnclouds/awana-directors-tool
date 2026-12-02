(this.AwanaVersions = this.AwanaVersions || {})['app-flagmode.js'] = '1.6.2';
// Flag anything: the Flag button in the top bar turns on flag mode; click any part of any tab to leave a note about it. The note is saved in the data file and listed on To do, with Go.
// The flag stores a trail of labels (flagtrail.js), not a screen position. Esc or the Flag button again leaves the mode.
(function () {
  const App = window.App, esc = App.esc, $ = id => document.getElementById(id), FT = window.FlagTrail, LC = window.LocationCode;
  const HEAD = 'h2,h3,h4,summary,.plabel,legend,.smhead,caption', PICK = 'button,a,input,select,textarea,label,th,td,summary,h1,h2,h3,h4,.chip,.pcell,.pblock,li,p';
  let on = false, hot = null, kind = 'flag'; const missing = new Set(); App.flagMissing = missing;
  const root = () => document.getElementById('tab-' + App.tab) || document.querySelector('main');
  const tabName = id => { const b = document.querySelector('.tabs button[data-tab="' + id + '"]'); return b ? FT.clean([...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')) || FT.clean(b.textContent) : id; };
  // The text of a node without the form controls inside it (a label that wraps a drop-down would otherwise read out every option).
  const ownText = n => { const c = n.cloneNode(true); c.querySelectorAll('select,textarea,input,option,script,style,.badge,i.info').forEach(x => x.remove()); return c.textContent; };
  const cellText = c => c ? ownText(c) : '';
  const colHeader = el => { const td = el.closest('td'), t = td && td.closest('table'); if (!t || !t.tHead || !t.tHead.rows.length) return ''; const h = t.tHead.rows[t.tHead.rows.length - 1].cells[td.cellIndex]; return h ? ownText(h) : ''; };
  const canPick = el => el?.nodeType === 1 && root().contains(el) &&
    !el.closest('dialog,#splash,.modal-wrap,#btnFlagMode,#btnBugMode,#infoTip,#flagLayer,.flagpop,.trailbar,.tabs');
  const pickTarget = el => {
    if (!canPick(el)) return null;
    const target = el.closest(PICK);
    return target && root().contains(target) ? target : el;
  };
  const pickBugTarget = el => canPick(el) ? el : null;
  const pick = el => kind === 'bug' ? pickBugTarget(el) : pickTarget(el);
  function labelOf(el) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      const lab = el.labels && el.labels[0] ? ownText(el.labels[0]) : '';
      return FT.firstText(el.getAttribute('aria-label'), lab, colHeader(el), el.placeholder, el.getAttribute('title'), el.name);
    }
    return FT.firstText(el.getAttribute('aria-label'), ownText(el), el.getAttribute('title'));
  }
  function headingOf(el) {
    for (let n = el.parentElement, top = root(); n && n !== top.parentElement; n = n.parentElement) {
      if (n.tagName === 'DETAILS') { const s = n.querySelector(':scope > summary'); if (s && s !== el) { const t = FT.short(FT.stable(ownText(s))); if (t) return t; } }
      for (let s = n.previousElementSibling; s; s = s.previousElementSibling) { if (s !== el && s.matches && s.matches(HEAD)) { const t = FT.short(FT.stable(ownText(s))); if (t) return t; } }
      if (n === top) break;
    }
    return '';
  }
  const rowOf = el => { const tr = el.closest('tr'); return tr ? FT.short(cellText(tr.cells[0])) : ''; };
  // N20: the view the flag is made in, read from the tab's own state (the same App.places the Recent places list uses) plus what that does not hold (the book tab). Only non-empty parts are returned.
  // The Person tab's part is the one SHOWN (App.personSub), not the one the leader last chose: a volunteer's Registration page opened as a fallback is Registration.
  // The Color teams grid and the Awards filters are not scoped here (their cells are told apart by the row's child and the column's quarter in the trail), so those flags match as they always did.
  function scopeNow() {
    const out = {}, add = (k, v) => { if (v) out[k] = String(v); };
    const pl = App.places && App.places[App.tab], st = pl && pl.get ? (pl.get() || {}).state || {} : {};
    if (App.tab === 'person') { add('kid', st.id); add('sub', App.personSub ? App.personSub() : st.sub); if (out.sub === 'progress' && App.sheets && App.sheets.book) add('book', App.sheets.book()); }
    else if (App.tab === 'attend') { add('date', st.date); add('room', st.room); }
    else if (App.tab === 'awards' || (App.tab === 'games' && App.sub !== 'teams')) add('date', st.date);
    return out;
  }
  App.flagScope = scopeNow;
  // The view check leaves the child out: a flag's child is compared element by element (FT.find, and the dialog below), because most tabs (Attendance, Awards, Uniforms) show many children at once.
  const viewOk = (f, sc) => FT.scopeOk(Object.assign({}, f, { kid: '' }), sc);
  function infoOf(el, sc) {
    const tr = el.closest('tr'); let rowIndex = 0;
    if (tr) { const rows = [...tr.closest('table').querySelectorAll('tr')], names = rows.map(r => FT.short(cellText(r.cells[0]))); rowIndex = FT.rowIndexOf(names, rows.indexOf(tr)); }
    // A row that names a child (data-id, as on Uniforms and Roster) gives the flag that child (S14): the child goes in the Child column, not in the Where trail.
    // (the Color teams grid names its child in data-kid: a separate attribute, because data-id rows have their own handlers)
    const rowKid = tr && tr.dataset ? tr.dataset.id || tr.dataset.kid || '' : '', scope = sc || scopeNow(), kid = rowKid || scope.kid || '';
    // The trail leaves out the row name only when the ROW names the child (as before), so a flag made earlier still compares; a child found from the page's own state goes in kid, not in the trail.
    return { kid, scope, trail: FT.build({ tab: tabName(App.tab), heading: headingOf(el), row: rowKid ? '' : rowOf(el), label: labelOf(el) }), rowIndex, label: labelOf(el) };
  }
  // ---- flag mode ----
  function setMode(v, k) {
    on = v; kind = on && k === 'bug' ? 'bug' : 'flag'; document.body.classList.toggle('flagmode', on);
    [['btnFlagMode', 'flag'], ['btnBugMode', 'bug']].forEach(([id, kd]) => { const b = $(id); if (!b) return; const lit = on && kind === kd; b.setAttribute('aria-pressed', lit ? 'true' : 'false'); b.classList.toggle('on', lit); });
    if (!on && hot) { hot.classList.remove('flagtarget'); hot = null; }
    if (on) App.flash(kind === 'bug' ? 'Click the part of the app you want to share. Esc or the Bug button leaves this mode.' : 'Flag mode: click anything to leave a note about it. Esc or the Flag button leaves flag mode.', 'info');
  }
  function indices(ancestor, el) {
    const path = [];
    while (el !== ancestor) {
      const parent = el.parentElement;
      if (!parent || path.length === LC.MAX_DEPTH) return null;
      const index = Array.prototype.indexOf.call(parent.children, el);
      if (index < 0 || index > LC.MAX_INDEX) return null;
      path.unshift(index);
      el = parent;
    }
    return path;
  }
  const people = () => App.season?.roster?.people || {};
  const rowPerson = row => {
    const roster = people();
    return [row.dataset.id, row.dataset.kid].find(id => id && Object.prototype.hasOwnProperty.call(roster, id));
  };
  function coordinates(tab, el, uuid) {
    const table = el.closest('table');
    const inTable = table && root().contains(table);
    let anchor = inTable ? table : el;
    let key;
    for (; anchor && root().contains(anchor); anchor = anchor.parentElement) {
      key = [anchor.getAttribute('data-loc'), anchor.id].find(name => name && LC.lookup(tab, name) &&
        anchor.getAttribute(LC.lookup(tab, name)) === name);
      if (key) break;
    }
    if (!key) return null;
    const row = inTable && el.closest('tr');
    if (!row || row.closest('table') !== table) {
      const path = indices(anchor, el);
      return path && (path.length ? { key, path } : { key });
    }
    const toTable = indices(anchor, table);
    const cell = el.closest('td,th'), col = cell?.parentElement === row ? cell.cellIndex : undefined;
    const toTarget = indices(col === undefined ? row : cell, el);
    if (!toTable || !toTarget || col > LC.MAX_INDEX) return null;
    const n = Array.prototype.indexOf.call(table.rows, row);
    if (!uuid && (n < 0 || n > LC.MAX_INDEX)) return null;
    // N97: a person who appears in more than one row of this table is told apart by occurrence (i), in table order.
    const sameRows = uuid ? Array.prototype.filter.call(table.rows, r => people()[rowPerson(r)]?.uuid === uuid) : [];
    const occurrence = sameRows.length > 1 ? sameRows.indexOf(row) : -1;
    const spot = { key, row: uuid ? (occurrence >= 0 ? { id: uuid, i: occurrence } : { id: uuid }) : { n } };
    if (col !== undefined) spot.col = col;
    if (toTarget.length) spot.path = [toTable, toTarget];
    else if (toTable.length) spot.path = toTable;
    return spot;
  }
  // N97: on the Person tab, the code names the person it is on, so it cannot open the same spot on whoever is selected.
  // The subject is the Person tab's person, or the child picked in a report (N97). Stored as a UUID, never as the roster key.
  const subjectOf = tab => {
    const id = tab === 'person' ? App.places?.person?.get?.()?.state?.id : tab === 'reports' && $('oKid') && !$('oKid').hidden ? $('oKidSel').value : null;
    return id && people()[id]?.uuid || undefined;
  };
  function shareDialog(el) {
    const tab = App.tab, dlg = $('dlg'), adapter = App.locationViews?.[tab];
    const view = LC.translateView(adapter?.get() || {}, true);
    if (tab === 'person' && App.places?.person?.get?.()?.state?.sub) view.sub = App.places.person.get().state.sub;      // N97: which part of the person's record
    const tr = el.closest('tr');
    const row = tr?.matches('[data-id],[data-kid]') ? tr : null;
    const id = row && rowPerson(row), uuid = id && people()[id].uuid;
    // A custom report or a selected child cannot be reproduced in another file.
    const spot = view.bundle || (row && !LC.isUuid(uuid)) ? null : coordinates(tab, el, uuid);
    const subject = subjectOf(tab);
    let share = LC.capture({ tab, ...spot, view, subject });
    if (spot && share.omitted.some(name => ['report', 'room', 'group'].includes(name))) {
      share = LC.capture({ tab, view, subject });
      share.omitted.push('spot');
    }
    setMode(false);
    if (row && (!spot?.row?.id || share.omitted.includes('spot'))) {
      App.flash('This spot cannot be shared', 'warn');
      return;
    }
    dlg.innerHTML = '<h3 style="margin-top:0">Share a location</h3><p>Send this code with your description. The recipient can open it in Debug.</p>' +
      (!spot || share.omitted.includes('spot') ? '<p class="status">This code opens the screen.</p>' : '') +
      (share.omitted.length ? '<p class="status">This code leaves out ' + esc(share.omitted.join(', ')) + '.</p>' : '') +
      '<label>Location code <input id="shareLocationCode" type="text" readonly></label><p id="shareLocationStatus" role="status"></p>' +
      '<div class="dlgbtns"><button type="button" id="shareLocationClose">Close</button><button type="button" id="copyLocation" class="primary">Copy location code</button></div>';
    const input = $('shareLocationCode');
    input.value = share.code;
    dlg.onchange = null;
    dlg.oncancel = null;
    $('shareLocationClose').onclick = () => dlg.close();
    $('copyLocation').onclick = async () => {
      try { await navigator.clipboard.writeText(input.value); $('shareLocationStatus').textContent = 'Location code copied.'; }
      catch (err) { input.focus(); input.select(); $('shareLocationStatus').textContent = 'Use your device’s Copy command to copy the selected code.'; }
    };
    dlg.showModal(); input.select();
  }
  const visible = el => !!el && !!el.getClientRects().length && getComputedStyle(el).visibility === 'visible' &&
    (!el.checkVisibility || el.checkVisibility({ contentVisibilityAuto: false, opacityProperty: true }));
  function unique(items, matches) {
    const hits = Array.from(items).filter(el => matches(el) && visible(el));
    return hits.length === 1 ? hits[0] : null;
  }
  const walk = (el, path) => path.reduce((node, index) => node?.children[index], el);
  // N97: a spot inside a collapsed disclosure (for example the Person tab's Filter) is opened, so it can be seen and highlighted.
  function resolveSpot(value) {
    const hit = resolveAt(value);
    for (let n = hit?.parentElement; n && n !== root(); n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true;
    return hit;
  }
  function resolveAt(value) {
    const { tab, key, row, col, path = [] } = value;
    const attr = LC.lookup(tab, key);
    const screen = root();
    // A display:contents anchor (the Person Filter on wide screens) has no box of its own, and an anchor inside a closed disclosure is not drawn yet; both are opened or checked below.
    const anchorable = el => visible(el) || getComputedStyle(el).display === 'contents' || !!el.closest('details');
    const found = [screen, ...screen.querySelectorAll('[' + attr + ']')].filter(el => el.getAttribute(attr) === key && anchorable(el));
    const anchor = found.length === 1 ? found[0] : null;
    if (!anchor) return null;
    if (!row) return walk(anchor, path);
    const [toTable, toTarget] = Array.isArray(path[0]) ? path : [path, []];
    const table = walk(anchor, toTable);
    if (table?.tagName !== 'TABLE' || !visible(table)) return null;
    const sameRow = item => people()[rowPerson(item)]?.uuid === row.id;
    const tr = row.id ? (row.i !== undefined ? [...table.rows].filter(sameRow)[row.i] : unique(table.rows, sameRow)) : table.rows[row.n];
    if (!tr) return null;
    return walk(col === undefined ? tr : tr.cells[col], toTarget);
  }
  function resolveLegacy(value) {
    const selector = value.target && LC.targets[value.tab][value.target];
    const anchor = selector && root().querySelector(selector);
    if (!value.row) return visible(anchor) ? anchor : null;
    const scope = visible(anchor) ? anchor : root();
    return value.row.id ?
      [...scope.querySelectorAll('tr[data-id]')].find(row => people()[row.dataset.id]?.uuid === value.row.id) :
      scope.querySelectorAll('tbody > tr')[value.row.n];
  }
  let locationHit, locationTimer, locationRequest = 0;
  App.openLocation = code => {
    const value = LC.decode(code), legacy = code.trim().startsWith('AW1.');
    if (App.draftPending && App.draftPending()) throw new Error('Apply or discard your pending changes before opening a location.');
    if (!$('tab-' + value.tab)) throw new Error('This screen is unavailable in this version.');
    const adapter = App.locationViews?.[value.tab];
    const view = legacy ? value.view || {} : LC.translateView(value.view || {}, false);
    // N97: a Person-tab code names its person by UUID. Unknown in this file: unavailable, not a guess.
    const subjectId = value.subject ? Object.keys(people()).find(id => people()[id].uuid === value.subject) : null;
    if (value.subject && !subjectId) throw new Error('This spot is unavailable in this view.');
    // Set only allowlisted view state. The location code supplies no selector.
    App.showTab(value.tab, value.tab === 'games' ? view.sub || 'games' : undefined);
    if (App.tab !== value.tab) return;
    // The subject's record opens on the code's part of it (sub); that key is applied here, not by an adapter.
    if (subjectId && value.tab === 'person') App.showPerson(subjectId, { sub: view.sub });
    const skipped = adapter ? adapter.open(view, subjectId) : Object.keys(view).filter(k => !(k === 'sub' && subjectId));
    const request = ++locationRequest;
    clearTimeout(locationTimer);
    locationHit?.classList.remove('flashflag');
    locationHit = null;
    const finish = () => {
      if (request !== locationRequest || App.tab !== value.tab) return;
      const hasSpot = value.key || value.target || value.row;
      const hit = hasSpot && (legacy || !skipped.length) && (legacy ? resolveLegacy(value) : resolveSpot(value));
      const found = visible(hit);
      if (found) {
        locationHit = hit;
        hit.scrollIntoView({ block: 'center' });
        hit.classList.add('flashflag');
        locationTimer = setTimeout(() => {
          hit.classList.remove('flashflag');
          locationHit = null;
        }, 2500);
      } else App.pageScroll.to(0);
      const unavailable = skipped.length || (hasSpot && !found);
      App.flash(unavailable ? 'Opened the screen. This spot is unavailable in this view.' : 'Opened the screen.', unavailable ? 'warn' : 'info');
    };
    const ready = adapter?.ready?.();
    if (ready) ready.then(finish);
    else finish();
  };
  function flagDialog(el) {
    const season = App.season, info = infoOf(el), dlg = $('dlg');
    const here = Season.flagList(season).filter(f => f.level === 'element' && f.tab === App.tab && FT.same(f.trail, info.trail) && (f.rowIndex || 0) === info.rowIndex && viewOk(f, info.scope) && (!f.kid || f.kid === info.kid));
    dlg.innerHTML = '<h3 style="margin-top:0">&#9873; Flag: ' + esc(info.label || 'this') + '</h3><p class="status">' + esc(FT.readable(info.trail)) + (info.rowIndex ? ' (row ' + (info.rowIndex + 1) + ' of that name)' : '') +
      '<br>The note shows on the To do tab, with a Go button to come back here, until you clear it.</p>' +
      here.map(f => '<p class="flagnote"><b class="notetext">' + esc(f.note) + '</b> <span class="status">' + esc(Model.md(f.at)) + '</span> <button type="button" data-dlgclear="' + esc(f.id) + '">Clear</button></p>').join('') +
      '<label>Note <textarea id="flNote" rows="3" style="width:100%" placeholder="What to check"></textarea></label><div class="dlgbtns"><button id="flCancel">Close</button><button id="flSave" class="primary">Add flag</button></div>';
    $('flCancel').onclick = () => dlg.close();
    $('flSave').onclick = () => {
      try { App.addFlag(Object.assign({}, info.scope, { level: 'element', kid: info.kid || undefined, tab: App.tab, trail: info.trail, label: info.label, rowIndex: info.rowIndex, note: $('flNote').value, filter: (el && el.tagName === 'SELECT' && el.id) ? { id: el.id, value: el.value } : undefined })); } catch (err) { App.flash(err.message, 'error'); return; }
      dlg.close(); setMode(false);
      if (App.updateTodoBadge) App.updateTodoBadge();
      App.flash('Flag added. It is on the To do tab.', 'info');
    };
    dlg.oncancel = () => setMode(false);
    dlg.querySelectorAll('[data-dlgclear]').forEach(b => { b.onclick = () => { App.clearFlag(b.dataset.dlgclear); dlg.close(); if (App.updateTodoBadge) App.updateTodoBadge(); }; });
    dlg.showModal(); $('flNote').focus();
  }
  document.addEventListener('click', e => {
    if (!on) return;
    if (e.target.closest('#btnFlagMode,#btnBugMode,dialog,#splash,.modal-wrap,#flagLayer,.flagpop')) return;      // a yellow flag and its popup work as they do outside flag mode
    e.preventDefault(); e.stopPropagation();
    if (!App.season) { App.flash('Open a data file first: the flag is kept in it.', 'warn'); setMode(false); return; }
    const el = pick(e.target); if (el) (kind === 'bug' ? shareDialog : flagDialog)(el);
  }, true);
  document.addEventListener('mouseover', e => { if (!on) return; const el = pick(e.target); if (el === hot) return; if (hot) hot.classList.remove('flagtarget'); hot = el; if (el) el.classList.add('flagtarget'); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && on && !document.querySelector('dialog[open]')) { e.preventDefault(); setMode(false); } });
  // Each button turns its own mode on; pressing the other one switches; pressing the same one again leaves the mode.
  $('btnFlagMode').addEventListener('click', () => { if (!on && !App.season) { App.flash('Open a data file first: the flag is kept in it.', 'warn'); return; } setMode(!(on && kind === 'flag'), 'flag'); });
  const bugBtn = $('btnBugMode'); if (bugBtn) bugBtn.addEventListener('click', () => { if (!on && !App.season) { App.flash('Open a data file first: then choose where to share.', 'warn'); return; } setMode(!(on && kind === 'bug'), 'bug'); });
  // The Bug button shows only when the Options switch is on (config.bugButton); off hides the button and leaves every report where it is.
  App.syncBugButton = () => { const b = $('btnBugMode'); if (!b) return; const show = !!(App.season && App.season.config && App.season.config.bugButton === true); b.hidden = !show; if (!show && on && kind === 'bug') setMode(false); };
  // ---- Go: open the tab, rebuild the trails there, and find the one that matches ----
  const candidates = () => { const cands = [], sc = scopeNow(); root().querySelectorAll('*').forEach(el => { if (pickTarget(el) !== el || !el.offsetParent) return; const i = infoOf(el, sc); cands.push({ trail: i.trail, rowIndex: i.rowIndex, kid: i.kid, ref: el }); }); return cands; };
  // A flag is looked for only in the view it was made in (FT.scopeOk): the same box on another child, book, sub-tab, night or class is not it.
  function locate(f) { if (!viewOk(f, scopeNow())) return null; const hit = FT.find(f, candidates()); return hit && hit.ref; }
  // Every flag's element at once (the candidates are rebuilt once): Map of flag id -> element, for the flags the open tab can place. Used by the yellow marks (app-flagmarks.js).
  App.flagLocateAll = flags => { const m = new Map(), c = candidates(), sc = scopeNow(); flags.forEach(f => { if (!viewOk(f, sc)) return; const hit = FT.find(f, c); if (hit) m.set(f.id, hit.ref); }); return m; };
  // Go opens the view the flag was made in, with the same place setters the Recent places list and Update now use: the child and the part of the Person tab (and the book), the night and class.
  function restoreView(f) {
    try {
      if (f.tab === 'person' && f.kid && App.showPerson) { if (f.book && App.sheets && App.sheets.focus) App.sheets.focus(f.kid, f.book); App.showPerson(f.kid, f.sub ? { sub: f.sub } : undefined); }
      else if ((f.date || f.room) && App.places && App.places[f.tab] && App.places[f.tab].set && App.places[f.tab].get) { const cur = (App.places[f.tab].get() || {}).state || {}; App.places[f.tab].set(Object.assign({}, cur, f.date ? { date: f.date } : {}, f.room ? { room: f.room } : {})); }
    } catch (e) { /* a view that cannot be restored leaves the tab as it is: the spot is then looked for there */ }
  }
  App.goElement = f => {
    missing.delete(f.id);
    if (!document.querySelector('.tabs button[data-tab="' + f.tab + '"]')) { App.flash('That tab no longer exists: ' + FT.readable(f.trail || []) + '.', 'warn'); return; }      // showTab would throw on a tab that is gone
    restoreView(f);
    if (App.tab !== f.tab) App.showTab(f.tab);
    setTimeout(() => {
      // N44: a filter the note was made on is set back first, so the spot is there to find.
      if (f.filter && f.filter.id) { const sel = document.getElementById(f.filter.id); if (sel && sel.tagName === 'SELECT' && [...sel.options].some(o => o.value === f.filter.value)) { sel.value = f.filter.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } }
      const el = locate(f);
      if (!el) { missing.add(f.id); App.flash('Spot not found: ' + FT.readable(f.trail) + '. The tab is open; the label or row may have changed.', 'warn'); if (App.tab === 'todo' && App.tabs && App.tabs.todo) App.tabs.todo(); return; }
      el.scrollIntoView({ block: 'center' }); el.classList.add('flashflag'); setTimeout(() => el.classList.remove('flashflag'), 2500);
    }, 300);
  };
  if (App.onRefresh) App.onRefresh.push(() => App.syncBugButton());      // a file opened, Undo or Redo, a merge: show or hide the button again
  App.flagTrail = { infoOf, locate };      // for the tests
})();

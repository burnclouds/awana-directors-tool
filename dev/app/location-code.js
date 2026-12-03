(this.AwanaVersions = this.AwanaVersions || {})['location-code.js'] = '1.5.2';
// Portable view state. Share only source-enumerated values and validated coordinates.
(function (root) {
  const Model = root.Model || require('./model.js');
  const registry = root.LocationRegistry || require('./location-registry.js');
  const MAX = 512, LEGACY_MAX = 420, MAX_INDEX = 999, MAX_DEPTH = 16;
  const tabIds = ['todo', 'attend', 'games', 'awards', 'roster', 'person', 'reports', 'uniforms', 'calendar', 'stats', 'history', 'options', 'validate', 'debug', 'store', 'help'];
  const reports = ['booksYear', 'handOut', 'announceList', 'ceremony', 'awardsByChild', 'standings', 'attendDates', 'handbooks', 'paceWatch', 'attendance', 'teams', 'binderClass', 'binderAll', 'binderTeams', 'noteSheets', 'progressSheets', 'photos', 'uniforms', 'lessons', 'clubCalendar', 'volunteers', 'pcChanges', 'incidentReport'];
  // Format keys are stable even if a control is renamed or moved. Selector values come from code only.
  const targets = {
    attend: { night: '#attDateWrap', room: '#attRoom', marks: '#attendWrap', count: '#attCount' },
    reports: { options: '#btnReportOptions', print: '#btnPrint', preview: '#report' },
    person: { picker: '#pePerson', record: '#personWrap', sheet: '#progressWrap' },
    options: { books: '#optBooksTop', bug: '#optBugOn' },
    calendar: { dates: '#calWrap', weekday: '#calClubDay' },
    debug: { code: '#dbgLocationCode' }
  };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const oneOf = (...xs) => x => xs.includes(x);
  const isDate = x => {
    if (!/^\d{4}-\d\d-\d\d$/.test(x)) return false;
    const d = new Date(x + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === x;
  };
  const fields = {
    attend: { date: isDate, room: oneOf(...Model.ROOM_ORDER, 'Unassigned'), absences: oneOf('all', 'upcoming') },
    reports: { report: oneOf(...reports), quarter: oneOf('Q1', 'Q2', 'Q3', 'Q4'),
      group: oneOf('all', 'Puggles', 'Cubbies', 'Sparks', 'T&T'), room: oneOf('all', ...Model.ROOM_ORDER, 'Unassigned'),
      order: oneOf('color', 'colorLast'), books: oneOf('current', 'all', 'blank'), blanks: n => /^(?:[1-9]|1\d|20)$/.test(n), noBook: oneOf('yes', 'no'), lessons: oneOf('yes', 'no') }
  };
  // N93: the row a spot is in. id = the person's stored UUID (person.uuid); n = the row's position in its table (0 to 999).
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  const validRow = r => !!r && typeof r === 'object' && !Array.isArray(r) && Object.keys(r).every(k => k === 'id' || k === 'n') &&
    (!has(r, 'id') || (typeof r.id === 'string' && UUID.test(r.id))) && Number.isInteger(r.n) && r.n >= 0 && r.n <= 999;
  function validateLegacy(x) {
    if (!x || !tabIds.includes(x.tab) || Object.keys(x).some(k => !['tab', 'target', 'view', 'row'].includes(k))) return false;
    if (has(x, 'target') && (typeof x.target !== 'string' || !has(targets[x.tab] || {}, x.target))) return false;
    if (has(x, 'row') && !validRow(x.row)) return false;
    if (!has(x, 'view')) return true;
    const allowed = fields[x.tab] || {};
    return !!x.view && typeof x.view === 'object' && !Array.isArray(x.view) &&
      Object.entries(x.view).every(([k, v]) => has(allowed, k) && typeof v === 'string' && allowed[k](v));
  }
  // Wire IDs stay fixed when display labels or the class ordering change.
  const roomIds = {
    r01: 'Puggles', r02: 'Cubbies', r03: 'Sparks A', r04: 'Sparks B', r05: 'Sparks C', r06: 'Sparks D',
    r07: 'T&T Boys (Group A)', r08: 'T&T Boys (Group B)', r09: 'T&T Girls (Group A)', r10: 'T&T Girls (Group B)',
    r11: 'Volunteers', r12: 'Unassigned'
  };
  const filterIds = {
    room: { ...roomIds, all: 'all' },
    group: { g01: 'Puggles', g02: 'Cubbies', g03: 'Sparks', g04: 'T&T', all: 'all' }
  };
  function translateView(view, toWire) {
    const translated = { ...view };
    for (const [key, ids] of Object.entries(filterIds)) {
      if (!has(view, key) || !view[key]) continue;
      translated[key] = toWire ? Object.keys(ids).find(id => ids[id] === view[key]) ?? null : ids[view[key]];
    }
    return translated;
  }
  const views = {
    attend: { room: oneOf(...Object.keys(roomIds)), absences: fields.attend.absences, date: fields.attend.date },      // N97 D2: the night is a calendar date, not personal data
    reports: { ...fields.reports, report: oneOf(...reports, 'statistics'),
      room: oneOf(...Object.keys(filterIds.room)), group: oneOf(...Object.keys(filterIds.group)),
      email: oneOf('yes', 'no') },      // N91: the Volunteers list's optional email column
    stats: { sub: oneOf('attendance', 'progress', 'teams'), frame: oneOf('quarter', 'year', 'all') },
    games: { sub: oneOf('games', 'teams') },
    person: { sub: oneOf('progress', 'attendance', 'awards', 'registration') },      // N97: which part of the subject's record
    // N97 adapters. The roster's search text is never captured (it is typed private text); only these enum filters are.
    roster: { room: oneOf(...Object.keys(filterIds.room)), role: oneOf('kid', 'vol'), inactive: oneOf('active', 'inactive', 'all'), nophotos: oneOf('Yes', 'No'), team: oneOf('Red', 'Blue', 'Green', 'Yellow', 'none') },
    awards: { group: oneOf(...Object.keys(filterIds.group)), room: oneOf(...Object.keys(filterIds.room)), sort: oneOf('class', 'award', 'earned') },
    uniforms: { filter: oneOf('order', 'receive', 'give') },
    todo: { onlyNew: oneOf('no'), ignored: oneOf('yes'), view: oneOf('task') },
    store: { view: oneOf('now'), sort: oneOf('name') }
  };
  const index = n => Number.isInteger(n) && n >= 0 && n <= MAX_INDEX;
  const isUuid = value => typeof value === 'string' && UUID.test(value);
  const plainProperties = (value, keys) => keys.every(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return typeof key === 'string' && descriptor.enumerable && has(descriptor, 'value');
  });
  function record(value, test) {
    if (!value || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false;
    const keys = Reflect.ownKeys(value);
    return plainProperties(value, keys) && keys.every(key => test(key, value[key]));
  }
  function list(value, max, test) {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > max) return false;
    const keys = Reflect.ownKeys(value).filter(key => key !== 'length');
    return keys.length === value.length && plainProperties(value, keys) &&
      keys.every((key, i) => key === String(i) && test(value[i]));
  }
  const validPath = path => list(path, MAX_DEPTH, index);
  const validView = (allowed, key, value) => has(allowed, key) && typeof value === 'string' && allowed[key](value);
  const lookup = (tab, key) => has(registry, tab) && has(registry[tab], key) ? registry[tab][key] : undefined;
  function validate(x) {
    if (!record(x, key => ['tab', 'key', 'row', 'col', 'view', 'path', 'subject'].includes(key)) ||
        !has(x, 'tab') || typeof x.tab !== 'string' || !has(registry, x.tab)) return false;
    const keyed = has(x, 'key'), row = has(x, 'row');
    if (keyed && (typeof x.key !== 'string' || !lookup(x.tab, x.key))) return false;
    // A row is {n}, {id}, or {id, i}: i is the occurrence of a person who appears in more than one row of the table (N97).
    const rowShape = r => { const ks = Object.keys(r); return (ks.length === 1 && (ks[0] === 'id' || ks[0] === 'n')) || (ks.length === 2 && ks.includes('id') && ks.includes('i')); };
    if (row && (!keyed || !record(x.row, (key, value) => key === 'id' ? isUuid(value) : (key === 'n' || key === 'i') && index(value)) ||
        !rowShape(x.row))) return false;
    // The subject: the UUID of the person the spot is on (N97). The Person tab's person, or the child picked in a report.
    if (has(x, 'subject') && (!['person', 'reports'].includes(x.tab) || !isUuid(x.subject))) return false;
    if (has(x, 'col') && (!row || !index(x.col))) return false;
    if (has(x, 'path') && (!keyed || !(validPath(x.path) || (row && x.path?.length === 2 && list(x.path, 2, validPath))))) return false;
    return !has(x, 'view') || record(x.view, (key, value) => validView(views[x.tab] || {}, key, value));
  }
  function packed(x) {
    return 'AW2.' + btoa(JSON.stringify(x)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  }
  function encode(x) {
    if (!validate(x)) throw new Error('Unsupported location.');
    const code = packed(x);
    if (code.length > MAX) throw new Error('This location code is too long.');
    return code;
  }
  // Capture projects source state through the same view allowlist used on decode.
  function capture({ tab, key, row, col, path, view, subject }) {
    const value = { tab }, omitted = [], allowed = views[tab] || {};
    if (key) value.key = key;
    if (row) value.row = row;
    if (subject) value.subject = subject;
    if (col !== undefined) value.col = col;
    if (path) value.path = path;
    if (view) {
      value.view = {};
      for (const [name, entry] of Object.entries(view)) {
        if (entry === undefined || entry === '') continue;
        if (validView(allowed, name, entry)) value.view[name] = entry;
        else omitted.push(name);
      }
    }
    if (!validate(value)) throw new Error('Unsupported location.');
    if (packed(value).length > MAX) {
      for (const name of ['key', 'row', 'col', 'path']) delete value[name];
      omitted.push('spot');
    }
    return { code: encode(value), omitted };
  }
  const isCode = input => typeof input === 'string' && /^AW[12]\./.test(input);
  function decode(input) {
    const code = typeof input === 'string' ? input.trim() : '';
    const legacy = code.startsWith('AW1.');
    if (code.length > (legacy ? LEGACY_MAX : MAX) || !/^AW[12]\.[A-Za-z0-9_-]+$/.test(code)) throw new Error('Enter a valid AW1 or AW2 location code.');
    let value;
    try { value = JSON.parse(atob(code.slice(4).replace(/-/g, '+').replace(/_/g, '/'))); }
    catch (err) { throw new Error('This location code is incomplete or damaged.'); }
    // An AW2 payload must contain exactly the fields we validated. Repacking
    // also rejects duplicate JSON properties hidden by JSON.parse.
    if (!(legacy ? validateLegacy(value) : validate(value) && packed(value) === code)) {
      throw new Error('This location code contains an unsupported screen, target, or filter.');
    }
    return value;
  }
  const api = { encode, decode, capture, translateView, isCode, isUuid, lookup, targets, MAX, MAX_DEPTH, MAX_INDEX };
  if (typeof module === 'undefined') root.LocationCode = api; else module.exports = api;
})(this);

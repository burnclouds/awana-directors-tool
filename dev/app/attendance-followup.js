(this.AwanaVersions = this.AwanaVersions || {})['attendance-followup.js'] = '1.0.0';
// N88: a read-only preview of the current absence run in one class.
(function (root) {
  const S = root.Season || require('./season.js'), Calendar = root.Calendar || require('./calendar.js');
  const validDate = date => typeof date === 'string' && S.isRealDate(date);
  const calendarDates = rows => (rows || []).filter(row => row && validDate(row.Date));
  const seasonStart = (season, rows) => S.seasonStart({ ...season, calendar: calendarDates(rows) });
  function yesterday(today) {
    if (!validDate(today)) return '';
    const date = new Date(today + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
  }

  function rowRank(row) {
    if (Calendar.countsNight(row)) return 2;
    return Calendar.stateOf(row) === 'event' ? 0 : 1;
  }

  function excluded(row, date, today, held, entered) {
    if (date >= today) return date === today ? 'tonight' : 'future';
    if (row && Calendar.isExcused(row)) return 'closure';
    if (row && !Calendar.countsNight(row)) {
      const state = Calendar.stateOf(row);
      return state === 'planned' ? 'no-club' : state;
    }
    if (row && row.Holiday) return 'holiday';
    if (!held.has(date)) return 'not-held';
    return entered ? '' : 'not-entered';
  }

  function preview(season, calRows, options = {}) {
    const out = { from: '', through: '', nights: [], listed: [], belowThreshold: 0, unknownJoin: [] };
    const { from, through, today, people = [], isChild } = options;
    if (!season?.attendance || !Array.isArray(calRows) || ![from, through, today].every(validDate)) return out;
    const calendar = calendarDates(calRows);
    const start = S.seasonStart({ ...season, calendar });
    if (!validDate(start)) return out;
    const first = from < start ? start : from, last = through < today ? through : yesterday(today);
    if (first > last) return out;
    out.from = first;
    out.through = last;
    const threshold = [2, 3, 4, 5, 6].includes(options.threshold) ? options.threshold : 3;

    const rows = new Map();
    for (const row of calendar) {
      const previous = rows.get(row.Date);
      if (!previous || rowRank(row) > rowRank(previous)) rows.set(row.Date, row);
    }
    const held = new Set(S.heldNights(season, calendar, isChild));
    const attendanceDates = Object.keys(season.attendance).filter(date => validDate(date) && date >= start).sort();
    const present = (date, id) => !!season.attendance[date]?.[id]?.a;
    const dates = [...new Set([...rows.keys(), ...attendanceDates])].sort();
    const counted = [];
    // Dates past the effective end can explain a requested range that extends beyond yesterday.
    for (const date of dates) {
      if (date < first || date > through) continue;
      const reason = excluded(rows.get(date), date, today, held, people.some(p => present(date, p.id)));
      out.nights.push({ date, counted: !reason, reason });
      if (!reason) counted.push(date);
    }

    for (const person of people) {
      const { id, joined } = person;
      const visits = attendanceDates.filter(date => present(date, id));
      const firstPresent = visits[0];
      const joinedFrom = validDate(joined) && (!firstPresent || joined < firstPresent) ? joined : firstPresent;
      if (!joinedFrom) { out.unknownJoin.push(id); continue; }
      const eligible = counted.filter(date => date >= joinedFrom);
      let i = eligible.length - 1;
      while (i >= 0 && !present(eligible[i], id)) i--;
      const missed = eligible.length - i - 1;
      if (missed < threshold) { out.belowThreshold++; continue; }
      const lastPresent = visits.filter(date => date <= last).pop() || '';
      out.listed.push({ id, missed, since: eligible[i + 1], lastPresent, counted: eligible.length, joinedFrom });
    }
    return out;
  }

  const api = { preview, seasonStart, yesterday };
  if (typeof module !== 'undefined') module.exports = api; else root.AttendanceFollowup = api;
})(this);

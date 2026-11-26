(this.AwanaVersions = this.AwanaVersions || {})['save-receipt.js'] = '1.0.0';
(function (root) {
  const MAX_BYTES = 25 * 1024 * 1024;
  const error = reason => ({ ok: false, reason });
  function fingerprint(text) {
    const raw = text.replace(/^\uFEFF/, '');
    if (!raw.trim()) return error('empty');
    let data;
    try { data = JSON.parse(raw); } catch (err) { return error('not-json'); }
    if (data?.format === 'awana-season-readable') return error('readable-copy');
    if (data?.format !== 'awana-season' || typeof data.year !== 'string' || !/^\d{4}-(?:\d{2}|\d{4})$/.test(data.year)) return error('not-a-data-file');
    const history = data.history === undefined ? [] : data.history;
    if (!Array.isArray(history)) return error('no-history');
    let changes = 0;
    for (const entry of history) {
      if (!entry || !Array.isArray(entry.changes)) return error('no-history');
      changes += entry.changes.length;
    }
    return { ok: true, year: data.year, changes };
  }

  function compare(expected, picked) {
    if (picked.year !== expected.year) return 'other-year';
    if (picked.changes < expected.changes) return 'older';
    if (picked.changes > expected.changes) return 'newer';
    return picked.changes ? 'match' : 'blank-match';
  }

  function result(expected, picked, at) {
    if (picked.reason === 'readable-copy') return { text: 'This is a Readable copy. Pick the .json you saved.', failed: true };
    if (!picked.ok || !expected.ok) {
      return { text: picked.reason === 'too-big' ? 'This file could not be read as a data file. It exceeds 25 MB.' : 'This file could not be read as a data file.', failed: true };
    }
    const observed = 'Club year ' + picked.year + ' · ' + (picked.changes ? picked.changes + ' recorded changes' : 'no recorded changes');
    const verdict = compare(expected, picked);
    if (verdict === 'other-year') return { text: observed + ' · The save was for ' + expected.year + '.', failed: true };
    if (verdict === 'blank-match') return { text: observed + ' · Same as the save at ' + at + '. Copies with zero changes cannot be told apart.', failed: false };
    if (verdict === 'match') return { text: observed + ' · Same count as the save at ' + at + '.', failed: false };
    const difference = Math.abs(picked.changes - expected.changes);
    return { text: observed + ' · ' + difference + (verdict === 'older' ? ' fewer' : ' more') + ' than the save at ' + at + ' (' + expected.changes + ').', failed: true };
  }

  const api = { MAX_BYTES, fingerprint, compare, result };
  if (typeof module !== 'undefined') module.exports = api; else root.SaveReceipt = api;
})(this);

#!/usr/bin/env node
// Scans tracked working copies and, when they differ, their staged copies.
// By default scans .md .txt .js .html .json .csv, except dev/test-data/,
// deploy/app/try/, and package-lock.json. Git lists nested repos without descending.
//   --root <folder>  use this repository instead of the script's repository.
//   --untracked      also scan untracked, non-ignored files, with the same filters.
//   --include <path> scan a file inside the root regardless of filters or ignore rules.
//                    Relative paths are rooted at --root. This flag is repeatable.
//   --strict         also match non-dictionary first or last name words of 4+ letters.
//   --show           print excerpts with matching names replaced by [NAME].
// Keep the data file outside the repository. Data errors use fixed messages without paths.
// Exit 0 for clean, 1 for hits, or 2 for usage or data problems.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const Season = require('../app/season.js'), M = require('../app/model.js');
const { C } = M;
// Planning Center credentials are reported on their own: file and line only, never the value (even with --show).
const pc = require('./pc-credentials.js'), pcSecret = pc.secret();
let credentialLines = 0;

function fail(message) {
  console.error(message);
  process.exit(2);
}

const usage = 'usage: node check-docs-for-names.js <real-data.json> [--root <repo folder>] [--strict] [--show] [--untracked] [--include <path>]...';
const dataError = 'cannot read the real data file (path not shown)';
const args = process.argv.slice(2);
const flags = new Set();
const includes = [];
let rootArg, dataArg;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--root' || arg === '--include') {
    const operand = args[++i];
    if (!operand || operand.startsWith('-')) fail(usage);
    if (arg === '--include') includes.push(operand);
    else {
      if (rootArg) fail(usage);
      rootArg = operand;
    }
  } else if (['--show', '--strict', '--untracked'].includes(arg) && !flags.has(arg)) {
    flags.add(arg);
  } else if (arg && !arg.startsWith('-') && !dataArg) {
    dataArg = arg;
  } else {
    fail(usage);
  }
}
if (!dataArg) fail(usage);

const show = flags.has('--show'), strict = flags.has('--strict'), untracked = flags.has('--untracked');
let root, dataPath;
try { root = fs.realpathSync(rootArg || path.join(__dirname, '..', '..')); } catch (e) { fail(usage); }
try { dataPath = fs.realpathSync(dataArg); } catch (e) { fail(dataError); }

function insideRoot(relative) {
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

if (insideRoot(path.relative(root, dataPath))) {
  fail('the real data file is inside the repository folder; move it out (path not shown)');
}

const included = new Set();
for (const include of includes) {
  const file = path.resolve(root, include);
  const relative = path.relative(root, file);
  const includeError = 'cannot include a file outside the repository or an unreadable file (path not shown)';
  try {
    const target = fs.realpathSync(file);
    if (!insideRoot(relative) || !insideRoot(path.relative(root, target)) || !fs.statSync(target).isFile()) fail(includeError);
  } catch (e) { fail(includeError); }
  included.add(relative.split(path.sep).join('/'));
}

function prepareMatchers() {
  const data = Season.fromJson(fs.readFileSync(dataPath, 'utf8'));
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), norm = s => String(s || '').trim().replace(/\s+/g, ' ').replace(/’/g, "'");
  const pairs = new Set(), single = new Set();
  const english = new Set(); try { fs.readFileSync('/usr/share/dict/words', 'utf8').split('\n').forEach(w => { if (w && w === w.toLowerCase()) english.add(w); }); } catch (e) { /* no dictionary: nothing is skipped */ }
  const word = w => { w = w.toLowerCase(); if (w.length >= 4 && !english.has(w)) single.add(w); };
  const people = Object.values(data.roster && data.roster.people || {}).map(e => e.pc || {});
  people.forEach(pc => {
    [[pc[C.FIRST], pc[C.LAST]], [pc['Registration Contact First Name'], pc['Registration Contact Last Name']]].forEach(([f, l]) => {
      f = norm(f); l = norm(l); if (f.length < 2 || l.length < 2) return;
      pairs.add(esc(f) + "[ ,.]{1,3}" + esc(l)); pairs.add(esc(l) + "[ ,.]{1,3}" + esc(f));      // "First Last" and "Last, First"
      (f + ' ' + l).match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’]*/g).forEach(word);
    });
  });
  Object.values(data.adults || {}).forEach(l => (l || []).forEach(a => { const n = norm(a.n); if (/ /.test(n) && n.length >= 5) pairs.add(esc(n)); }));
  if (!pairs.size) fail('no names found in that data file');
  const edge = "(^|[^A-Za-zÀ-ÿ'])", tail = "(?![A-Za-zÀ-ÿ'])";
  const fullRe = new RegExp(edge + '(?:' + [...pairs].join('|') + ')' + tail, 'i');
  const oneRe = single.size ? new RegExp(edge + '(?:' + [...single].map(esc).join('|') + ')' + tail, 'i') : null;
  const maskRe = new RegExp(fullRe.source + (strict && oneRe ? '|' + oneRe.source : ''), 'gi');
  const hitRe = strict && oneRe ? new RegExp('(?:' + fullRe.source + ')|(?:' + oneRe.source + ')', 'i') : fullRe;
  return { hitRe, maskRe, patterns: pairs.size };
}

let matchers;
try { matchers = prepareMatchers(); } catch (e) { fail(dataError); }
const { hitRe, maskRe, patterns } = matchers;

function git(...args) {
  return cp.execFileSync('git', args, { cwd: root, encoding: 'utf8' });
}

function gitPaths(...args) {
  return new Set(git(...args).split('\0').filter(Boolean));
}

const tracked = gitPaths('ls-files', '-z');
const SKIP = [/^dev\/test-data\//, /^deploy\/app\/try\//, /(^|\/)package-lock\.json$/];
const candidate = f => /\.(md|txt|js|html|json|csv)$/.test(f) && !SKIP.some(r => r.test(f));
const others = untracked ? [...gitPaths('ls-files', '-z', '--others', '--exclude-standard')]
  .filter(f => !tracked.has(f) && candidate(f)) : [];
const trackedCandidates = [...tracked].filter(f => candidate(f) || included.has(f));
const working = new Set([...trackedCandidates, ...others, ...included]);
// With intent-to-add entries invisible, their diff status is A and there is no staged copy.
const changed = gitPaths('diff', '--name-only', '-z', '--ita-invisible-in-index', '--diff-filter=a');
let found = 0, files = 0, staged = 0;

function scan(f, text) {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    if (pc.matches(line, pcSecret)) {
      credentialLines++;
      console.log(f + ':' + (i + 1) + ': Planning Center credential (value not shown)');
      return;
    }
    if (!hitRe.test(line)) return;
    hits.push(i + 1);
    if (show) {
      const masked = line.replace(maskRe, '$1[NAME]').trim();
      const at = masked.indexOf('[NAME]');
      console.log('  ' + f + ':' + (i + 1) + ': ' + masked.slice(Math.max(0, at - 70), at + 90));
    }
  });
  if (hits.length) {
    files++;
    found += hits.length;
    console.log(f + ':' + hits.slice(0, 20).join(',') + (hits.length > 20 ? ',… (' + hits.length + ' lines)' : ''));
  }
}

for (const f of working) {
  let text;
  try { text = fs.readFileSync(path.join(root, f), 'utf8'); } catch (e) { continue; }
  scan(f, text);
}

for (const f of trackedCandidates) {
  if (!changed.has(f)) continue;
  scan(f + ' (staged)', git('show', ':' + f));
  staged++;
}

const scope = [patterns + ' name patterns checked', tracked.size + ' tracked files'];
if (untracked) scope.push(others.length + ' untracked files');
scope.push(staged + ' staged copies');
if (includes.length) scope.push(included.size + ' included');
const result = found
  ? found + ' line(s) in ' + files + ' file(s) contain ' + (strict ? 'a name' : 'a full name') + ' from that data file (the names are not printed). Take them out, then run this again.'
  : 'no ' + (strict ? 'name' : 'full name') + ' from that data file in any tracked file';
console.log(result + ' (' + scope.join(', ') + ')');
if (credentialLines) console.log(credentialLines + ' line(s) hold a Planning Center credential (values not shown). Remove them and run this again.');
process.exit(found || credentialLines ? 1 : 0);

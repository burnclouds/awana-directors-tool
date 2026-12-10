// The release records agree (CR-07): the top CHANGELOG entry names the live version or the current playtest candidate. The selected deploy/ must match its source version
// (page and every script's version line, plus the playtest service worker stamp). While the top entry says "unreleased" the deploy checks are skipped unless strict mode is enabled.
// Usage: node test/release-consistency.test.js
const assert = require('assert'), fs = require('fs'), path = require('path');
let passed = 0, failed = 0;
function test(name, fn) { try { const r = fn(); passed++; console.log('  ' + (r === 'skip' ? 'skip ' : 'ok   ') + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
// AWANA_RELEASE_CHANNEL=playtest selects deploy/playtest/app. The default checks deploy/app.
const root = path.join(__dirname, '..', '..', '..'), dev = path.join(root, 'dev', 'app');
const channel = process.env.AWANA_RELEASE_CHANNEL === 'playtest' ? 'playtest' : 'live';
const dep = channel === 'playtest' ? path.join(root, 'deploy', 'playtest', 'app') : path.join(root, 'deploy', 'app');
const read = f => fs.readFileSync(f, 'utf8'), meta = (html, n) => ((new RegExp('<meta name="' + n + '" content="([^"]*)"').exec(html)) || [])[1];
const log = read(path.join(root, 'CHANGELOG.md')), top = /^## (\S+)([^\n]*)/m.exec(log) || [];
const topVer = top[1] || '', topNote = top[2] || '';
const sourcePage = read(path.join(dev, 'index.html'));
const liveVer = meta(sourcePage, 'app-version');
const candidate = meta(sourcePage, 'app-candidate'), build = meta(sourcePage, 'app-candidate-build');
const playtestSuffix = '-playtest.' + build, playtestVer = candidate + playtestSuffix;
const expectedPage = channel === 'playtest' ? playtestVer : liveVer;

test('the top CHANGELOG entry matches the live version or the selected playtest candidate', () => {
  assert.match(liveVer || '', /^\d+\.\d+\.\d+[A-Za-z]$/, 'source app-version');
  if (channel === 'playtest') {
    assert.match(candidate || '', /^\d+\.\d+\.\d+$/, 'source app-candidate');
    assert.match(build || '', /^[1-9]\d*$/, 'source app-candidate-build');
  }
  // A pending playtest candidate may sit on top for either channel: the live release check then passes, and the deploy/ match is checked only where the entry says it is built (below).
  assert(topVer === liveVer || topVer === playtestVer,
    'CHANGELOG says ' + topVer + ', expected ' + liveVer + ' or ' + playtestVer);
});
test('the Published line does not call the top version committed or live before it is', () => {
  const pub = (/\*\*Published:\*\*[^\n]*/.exec(log) || [''])[0];
  assert(!new RegExp(topVer.replace(/\./g, '\\.') + '[^.\\n]{0,40}(committed|live on)', 'i').test(pub) || /unreleased/.test(topNote) === false, 'Published line: ' + pub.slice(0, 160));
});
test('when the top entry says it is built in deploy/, the page, scripts and playtest worker agree with dev', () => {
  // N9 point 1: AWANA_STRICT_DEPLOY (set in pages.yml) makes the check real whatever the CHANGELOG says: dev and deploy/ must match.
  // A playtest build on top (unreleased) is checked against deploy/playtest only; the live site is compared when a live release is on top, so a playtest push does not need a live rebuild.
  if (channel === 'live' && topVer === playtestVer) return 'skip';
  if (!process.env.AWANA_STRICT_DEPLOY && (/unreleased/.test(topNote) ||
    (!/built/.test(topNote) && !(channel === 'playtest' && topVer === playtestVer)))) return 'skip';
  assert(fs.existsSync(path.join(dep, 'index.html')), 'deploy/app/index.html is missing');
  const page = read(path.join(dep, 'index.html'));
  const pageVer = meta(page, 'app-version') || '';
  assert.strictEqual(pageVer, expectedPage, channel + ' deploy page version is ' + pageVer + ', expected ' + expectedPage);
  if (channel === 'playtest') {
    const buildDate = meta(sourcePage, 'app-build') || '';
    assert.match(buildDate, /^\d{4}-\d{2}-\d{2}$/, 'source app-build');
    assert.strictEqual(meta(page, 'app-build'), buildDate, 'playtest deploy build date');
    const workerRelease = dir => (/^const RELEASE = '([^']+)';$/m.exec(read(path.join(dir, 'sw.js'))) || [])[1];
    assert.strictEqual(workerRelease(dev), '__RELEASE__', 'source sw.js release placeholder');
    assert.strictEqual(workerRelease(dep), expectedPage + '+' + buildDate, 'playtest sw.js release ID');
  }
  const bad = [];
  // Playtest-only scripts (N71): make-deploy.sh leaves them out of the live build on purpose, so a live check does not expect them in deploy/.
  const LIVE_LEFT_OUT = channel === 'playtest' ? [] : ['app-pc-connect.js', 'app-pc-roster.js'];
  fs.readdirSync(dev).filter(f => /\.js$/.test(f) && f !== 'sw.js' && f !== 'drive-config.js' && !LIVE_LEFT_OUT.includes(f)).forEach(f => {
    const v = s => (/\['[^']+'\] = '([^']+)'/.exec(s.split('\n', 1)[0]) || [])[1];
    if (!fs.existsSync(path.join(dep, f))) return bad.push(f + ' missing from deploy/');
    // Selected playtest scripts carry the current build suffix.
    const sourceVersion = v(read(path.join(dev, f)));
    const builtVersion = v(read(path.join(dep, f)));
    if (builtVersion !== sourceVersion && !(channel === 'playtest' && builtVersion === sourceVersion + playtestSuffix)) {
      bad.push(f + ' ' + sourceVersion + ' (dev) vs ' + builtVersion + ' (deploy)');
    }
  });
  assert.deepStrictEqual(bad, [], 'out of step with deploy/');
});

console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);

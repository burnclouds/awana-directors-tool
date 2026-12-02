// N9 point 1, N73 and N89: check the live and playtest trees for missing assets, stray files, non-TEST demo data, and secrets.
// The Drive client ID and API key in drive-config.js are public by design (browser keys, restricted by referrer in Google's console): they are not secrets.
// Planted problems are only ever written to temporary copies, never to the repo. Invented data only. Usage: node test/deploy-contents.test.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');
// A temporary credentials file with an invented secret, for the literal-secret case. Removed when the test exits.
const credsFile = path.join(os.tmpdir(), 'pc-creds-test-' + process.pid + '.txt');
fs.writeFileSync(credsFile, 'Client ID:\nTESTONLY-client\n\nSecret:\nTESTONLY-literal-secret-42\n');
process.env.PC_CREDENTIALS_FILE = credsFile;
process.on('exit', () => { try { fs.unlinkSync(credsFile); } catch (e) { /* already gone */ } });
let passed = 0, failed = 0;
function test(name, fn) { try { const r = fn(); passed++; console.log('  ' + (r === 'skip' ? 'skip ' : 'ok   ') + name); } catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n')[0]); } }
const TEXT = /\.(js|html|css|json|csv|svg|md|txt)$/i;
const walk = (dir, rel = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name), path.join(rel, e.name)) : [path.join(rel, e.name)]);
const EMAIL = /[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[a-z]{2,})/gi, PHONE = /(?<!\d)(\d{3})[-. ](\d{3})[-. ](\d{4})(?!\d)/g;
const SAFE_DOMAIN = /(^|\.)(example\.(com|org|net)|invalid)$/i;

// Returns a list of problems in a deploy/app folder. Empty list = clean.
function problems(app) {
  const out = [], files = walk(app);
  files.forEach(f => {
    const inTry = f.startsWith('try' + path.sep), base = path.basename(f);
    if (!inTry) {
      if (!/\.(js|html|css)$/.test(base) && base !== 'manifest.json' && !/^icon.*\.(png|svg)$/.test(base)) out.push('not an app file outside try/: ' + f);
    } else if (!(/TEST.*\.(json|csv)$/.test(base) || base === 'manifest.json')) out.push('not a TEST file in try/: ' + f);
    if (inTry && /\.json$/.test(base) && base !== 'manifest.json') {
      let j = null; try { j = JSON.parse(fs.readFileSync(path.join(app, f), 'utf8')); } catch (e) { out.push('try/ json does not parse: ' + f); }
      if (j && j.fake !== true) out.push('try/ json is not marked fake: ' + f);
    }
    if (inTry && TEXT.test(base)) {
      const text = fs.readFileSync(path.join(app, f), 'utf8');
      for (const m of text.matchAll(EMAIL)) if (!SAFE_DOMAIN.test(m[1])) { out.push('e-mail outside the invented domains in ' + f); break; }
      for (const m of text.matchAll(PHONE)) if (!(m[2] === '555' && /^01\d\d$/.test(m[3]))) { out.push('phone-shaped number outside 555-01xx in ' + f); break; }
    }
  });
  const cfg = path.join(app, 'drive-config.js');
  if (fs.existsSync(cfg) && /client_secret|refresh_token|-----BEGIN/.test(fs.readFileSync(cfg, 'utf8'))) out.push('drive-config.js holds a secret (client secret, refresh token or a key block)');
  // Planning Center credentials (personal access token, access tokens, or the secret in the credentials file) must never reach a built file.
  // Only the file is named; the matching value is never printed.
  const pc = require('../../tools/pc-credentials.js'), pcSecret = pc.secret();
  files.forEach(f => {
    if (!TEXT.test(f)) return;
    fs.readFileSync(path.join(app, f), 'utf8').split('\n').forEach((line, i) => {
      if (pc.matches(line, pcSecret)) out.push('Planning Center credential in ' + f + ' line ' + (i + 1) + ' (value not shown)');
    });
  });
  const sw = path.join(app, 'sw.js');
  if (fs.existsSync(sw) && /__RELEASE__|__SHELL__/.test(fs.readFileSync(sw, 'utf8'))) out.push('sw.js has an unstamped placeholder (__RELEASE__ or __SHELL__)');
  return out;
}

function missing(app) {
  const required = new Set(['manifest.json', 'try/manifest.json']);
  const isFile = file => fs.statSync(path.join(app, file), { throwIfNoEntry: false })?.isFile();
  const read = file => isFile(file) ? fs.readFileSync(path.join(app, file), 'utf8') : undefined;

  const manifest = read('manifest.json');
  if (manifest !== undefined) {
    for (const { src } of JSON.parse(manifest).icons || []) required.add(src);
  }
  for (const [link] of (read('index.html') || '').matchAll(/<link\b[^>]*>/gi)) {
    const rel = link.match(/\srel\s*=\s*["'](manifest|apple-touch-icon)["']/i);
    const href = link.match(/\shref\s*=\s*["']([^"']+)["']/i);
    if (rel && href) required.add(href[1]);
  }
  const shell = (read('sw.js') || '').match(/^\s*const SHELL\s*=\s*(\[.*\]);\s*$/m);
  if (shell) {
    for (const file of JSON.parse(shell[1])) required.add(file);
  }
  const demo = read('try/manifest.json');
  if (demo !== undefined) {
    const entries = JSON.parse(demo);
    for (const key of ['data', 'export', 'import']) {
      if (entries[key]) required.add('try/' + entries[key]);
    }
  }
  return [...required].filter(file => !isFile(file)).map(file => 'missing ' + file);
}

const override = process.env.DEPLOY_CONTENTS_ROOT;
const channel = process.env.DEPLOY_CONTENTS_CHANNEL;
const root = override ?? path.join(__dirname, '..', '..', '..', 'deploy');
const liveName = 'the committed deploy/ folder is clean';
const playtestName = 'the committed deploy/playtest folder is clean';

function isDirectory(dir) {
  return fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory();
}

// D5b: the live tree must never carry the playtest-only scripts, at any depth.
function playtestFiles(app) {
  return walk(app).map(f => path.basename(f)).filter(n => n === 'playtest.js' || n === 'build-channel.js').map(n => 'playtest file in the live tree: ' + n);
}

function checkDeploy(root) {
  const liveApp = path.join(root, 'app');
  const playtest = path.join(root, 'playtest');
  const playtestApp = path.join(playtest, 'app');
  return {
    // The guard applies to the live tree only. A playtest candidate (DEPLOY_CONTENTS_CHANNEL=playtest) has its own app/ folder, which is supposed to hold playtest.js.
    live: isDirectory(liveApp) ? [...problems(liveApp), ...missing(liveApp), ...(channel === 'playtest' ? [] : playtestFiles(liveApp))] : ['no deploy/app folder'],
    playtest: !fs.existsSync(playtest) ? 'absent' :
      isDirectory(playtestApp) ? [...problems(playtestApp), ...missing(playtestApp)] : ['deploy/playtest has no app folder'],
  };
}

const checks = checkDeploy(root);
test(liveName, () => {
  assert(channel === undefined || (channel === 'playtest' && override !== undefined),
    'live: invalid DEPLOY_CONTENTS_CHANNEL');
  if (channel === 'playtest' && !fs.lstatSync(path.join(root, 'app'), { throwIfNoEntry: false })) {
    const entries = fs.readdirSync(root);
    const playtest = path.join(root, 'playtest');
    if (entries.length === 1 && entries[0] === 'playtest' &&
        fs.lstatSync(playtest, { throwIfNoEntry: false })?.isDirectory() &&
        fs.lstatSync(path.join(playtest, 'app'), { throwIfNoEntry: false })?.isDirectory()) return 'skip';
  }
  assert(checks.live.length === 0, 'live: ' + checks.live.join(' | '));
});
test(playtestName, () => {
  if (checks.playtest === 'absent') return 'skip';
  assert(checks.playtest.length === 0, 'playtest: ' + checks.playtest.join(' | '));
});

if (override === undefined && channel === undefined) {
  const liveApp = path.join(root, 'app');
  const playtestApp = path.join(root, 'playtest', 'app');

  function withTempDeploy(run, copyApps = false, copyPlaytest = copyApps) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-contents-'));
    try {
      if (copyApps) {
        fs.cpSync(liveApp, path.join(tmp, 'app'), { recursive: true });
      }
      if (copyPlaytest) {
        fs.cpSync(isDirectory(playtestApp) ? playtestApp : liveApp, path.join(tmp, 'playtest', 'app'), { recursive: true });
      }
      run(tmp);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }

  function writeDemo(app, file, contents) {
    const dir = path.join(app, 'try');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, file), contents);
  }

  function planted(label, plant, expected) {
    for (const channel of ['live', 'playtest']) {
      test(channel + ': a planted ' + label + ' is caught', () => withTempDeploy(tmp => {
        const app = channel === 'live' ? path.join(tmp, 'app') : path.join(tmp, 'playtest', 'app');
        const other = channel === 'live' ? 'playtest' : 'live';
        plant(app);
        const result = checkDeploy(tmp);
        assert(result[channel] !== 'absent' && result[channel].some(problem => problem.includes(expected)),
          channel + ': expected ' + expected + '; got ' + JSON.stringify(result[channel]));
        assert(result[other].length === 0, other + ': expected no problems; got ' + JSON.stringify(result[other]));
      }, true));
    }
  }

  function validate(tmp, status, strict = process.env.AWANA_STRICT_DEPLOY, hint, useRoot = true) {
    const env = { ...process.env, DEPLOY_CONTENTS_ROOT: tmp };
    if (strict == null) delete env.AWANA_STRICT_DEPLOY;
    else env.AWANA_STRICT_DEPLOY = strict;
    if (!useRoot) delete env.DEPLOY_CONTENTS_ROOT;
    if (hint === undefined) delete env.DEPLOY_CONTENTS_CHANNEL;
    else env.DEPLOY_CONTENTS_CHANNEL = hint;
    const capture = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-validator-'));
    const log = path.join(capture, 'validator.log');
    const fd = fs.openSync(log, 'w');
    try {
      const result = spawnSync(process.execPath, [__filename], { env, stdio: ['ignore', fd, fd] });
      if (result.error) throw result.error;
      const output = fs.readFileSync(log, 'utf8');
      assert.strictEqual(result.status, status,
        'expected exit ' + status + ', got ' + result.status + ': ' + JSON.stringify(output));
      assert(!output.includes('SKIP: needs real files'), 'validator used the runner skip marker');
      return output;
    } finally {
      fs.closeSync(fd);
      fs.rmSync(capture, { recursive: true, force: true });
    }
  }

  planted('stray file in the app folder', d => fs.writeFileSync(path.join(d, 'notes.txt'), 'x'), 'not an app file outside try/: notes.txt');
  planted('json in try/ without TEST in its name', d => writeDemo(d, 'club.json', '{"fake":true}'), 'not a TEST file in try/');
  planted('TEST json without the fake flag', d => writeDemo(d, 'x-TEST.json', '{"people":[]}'), 'not marked fake');
  planted('e-mail outside the invented domains', d => writeDemo(d, 'x-TEST.csv', 'Email\nsomeone@realmail.test\n'), 'e-mail outside the invented domains');
  planted('phone number outside 555-01xx', d => writeDemo(d, 'x-TEST.csv', 'Phone\n000-555-0200\n'), 'phone-shaped number outside 555-01xx');
  planted('secret in drive-config.js', d => fs.appendFileSync(path.join(d, 'drive-config.js'), '\n// client_secret: placeholder\n'), 'holds a secret');
  // The fixture strings are joined from parts so that this tracked file does not itself contain a token-shaped value.
  planted('Planning Center token', d => fs.appendFileSync(path.join(d, 'app-pc-connect.js'), '\n// ' + ['pco', 'pat'].join('_') + '_TESTONLY0001\n'), 'Planning Center credential');
  planted('access token value', d => fs.appendFileSync(path.join(d, 'app-pc-connect.js'), "\nconst x = { access_token: '" + 'TESTONLY' + 'TOKENVALUE0000000001' + "' };\n"), 'Planning Center credential');
  planted('the secret from the credentials file', d => fs.appendFileSync(path.join(d, 'app-pc-connect.js'), '\n// TESTONLY-literal-secret-42\n'), 'Planning Center credential');
  planted('unstamped service worker',d => fs.writeFileSync(path.join(d, 'sw.js'), "const RELEASE = '__RELEASE__';\n"), 'unstamped placeholder');

  for (const name of ['playtest.js', 'build-channel.js']) {
    test('live: a planted ' + name + ' gives the playtest-file diagnostic', () => withTempDeploy(tmp => {
      fs.writeFileSync(path.join(tmp, 'app', name), '// x\n');
      const result = checkDeploy(tmp);
      assert(result.live.includes('playtest file in the live tree: ' + name), 'got ' + JSON.stringify(result.live));
    }, true));
  }
  test('live: a nested playtest.js fails', () => withTempDeploy(tmp => {
    fs.mkdirSync(path.join(tmp, 'app', 'sub'));
    fs.writeFileSync(path.join(tmp, 'app', 'sub', 'playtest.js'), '// x\n');
    assert(checkDeploy(tmp).live.includes('playtest file in the live tree: playtest.js'));
  }, true));
  test('playtest: both files in the playtest tree pass with no live diagnostic', () => withTempDeploy(tmp => {
    for (const name of ['playtest.js', 'build-channel.js']) fs.writeFileSync(path.join(tmp, 'playtest', 'app', name), '// x\n');
    const result = checkDeploy(tmp);
    assert.deepStrictEqual(result.playtest, [], JSON.stringify(result.playtest));
    assert.deepStrictEqual(result.live, [], JSON.stringify(result.live));
  }, true));

  test('a missing live app fails the live check', () => withTempDeploy(tmp => {
    const output = validate(tmp, 1);
    assert(output.includes('  FAIL ' + liveName + '\n       live: no deploy/app folder'), 'missing live app diagnostic');
  }));

  const liveFailure = '  FAIL ' + liveName;
  const playtestFailure = '  FAIL ' + playtestName;
  const liveSkip = '  skip ' + liveName;
  for (const [label, plant, status, expected] of [
    ['a clean playtest-only candidate', () => {}, 0, liveSkip],
    ['broken playtest demo', tmp => writeDemo(path.join(tmp, 'playtest/app'), 'x-TEST.json', '{}'), 1, playtestFailure],
    ['incomplete playtest app', tmp => fs.rmSync(path.join(tmp, 'playtest/app/manifest.json')), 1, playtestFailure],
    ['missing playtest app', tmp => fs.rmSync(path.join(tmp, 'playtest/app'), { recursive: true }), 1, liveFailure],
    ['absent playtest', tmp => fs.rmSync(path.join(tmp, 'playtest'), { recursive: true }), 1, liveFailure],
    ['invalid live app', tmp => fs.mkdirSync(path.join(tmp, 'app')), 1, 'live: missing manifest.json'],
    ['stray App directory', tmp => fs.mkdirSync(path.join(tmp, 'App')), 1, liveFailure],
    ['stray redirect', tmp => fs.writeFileSync(path.join(tmp, 'index.html'), 'TEST'), 1, liveFailure],
    ['non-directory live entry', tmp => fs.writeFileSync(path.join(tmp, 'app'), 'TEST'), 1, liveFailure],
    ['dangling live link', tmp => fs.symlinkSync('missing', path.join(tmp, 'app')), 1, liveFailure],
  ]) {
    test('playtest opt-in handles ' + label, () => withTempDeploy(tmp => {
      plant(tmp);
      assert(validate(tmp, status, null, 'playtest').includes(expected));
    }, false, true));
  }
  test('a clean playtest-only candidate without the opt-in fails', () => withTempDeploy(tmp => {
    assert(validate(tmp, 1).includes(liveFailure));
  }, false, true));
  test('playtest opt-in requires an override root', () => withTempDeploy(tmp => {
    const output = validate(tmp, 1, null, 'playtest', false);
    assert(output.includes('live: invalid DEPLOY_CONTENTS_CHANNEL'));
  }));
  test('the override rejects an invalid channel hint', () => withTempDeploy(tmp => {
    assert(validate(tmp, 1, null, 'live').includes('live: invalid DEPLOY_CONTENTS_CHANNEL'));
  }, true));

  for (const strict of [null, '1']) {
    test('an absent playtest channel is skipped' + (strict ? ' in strict mode' : ''), () => withTempDeploy(tmp => {
      const output = validate(tmp, 0, strict);
      assert(output.includes('  ok   ' + liveName + '\n'), 'missing clean live result');
      assert(output.includes('  skip ' + playtestName + '\n'), 'missing playtest skip');
      assert(output.includes('2 passed, 0 failed'), 'skip did not count as passed');
    }, true, false));
  }

  test('a playtest channel without an app fails the playtest check', () => withTempDeploy(tmp => {
    fs.mkdirSync(path.join(tmp, 'playtest'));
    const output = validate(tmp, 1);
    assert(output.includes('  ok   ' + liveName + '\n'), 'missing clean live result');
    assert(output.includes('  FAIL ' + playtestName + '\n       playtest: deploy/playtest has no app folder'), 'missing playtest app diagnostic');
  }, true, false));

  function missingCase(label, change, channel = 'playtest') {
    test(channel + ': ' + label, () => withTempDeploy(tmp => {
      const app = channel === 'playtest' ? path.join(tmp, 'playtest', 'app') : path.join(tmp, 'app');
      const file = change(app);
      const output = validate(tmp, 1);
      const otherName = channel === 'playtest' ? liveName : playtestName;
      assert(output.includes('  ok   ' + otherName + '\n'), 'missing clean result for the other channel');
      const diagnostic = output.split('\n').find(line => line.startsWith('       ' + channel + ': '));
      assert(diagnostic?.trim().slice(channel.length + 2).split(' | ').includes('missing ' + file),
        channel + ': expected missing ' + file + '; got ' + diagnostic);
    }, true));
  }

  for (const file of ['manifest.json', 'icon-192.png', 'icon-512.png', 'try/manifest.json']) {
    missingCase('removing ' + file + ' fails', app => {
      fs.unlinkSync(path.join(app, file));
      return file;
    });
  }
  for (const key of ['data', 'export', 'import']) {
    missingCase('removing the demo ' + key + ' file fails', app => {
      const manifest = JSON.parse(fs.readFileSync(path.join(app, 'try', 'manifest.json'), 'utf8'));
      const file = 'try/' + manifest[key];
      fs.unlinkSync(path.join(app, file));
      return file;
    });
  }
  missingCase('a playtest app without its demo fails', app => {
    fs.rmSync(path.join(app, 'try'), { recursive: true });
    return 'try/manifest.json';
  });

  const brokenReferences = [
    ['manifest.json', /("src"\s*:\s*")[^"]+/, '$1', 'icon-missing-manifest.png'],
    ['index.html', /(<link rel="manifest" href=")[^"]+/, '$1', 'missing-linked-manifest.json'],
    ['index.html', /(<link rel="apple-touch-icon" href=")[^"]+/, '$1', 'icon-missing-apple.png'],
    ['sw.js', /^(const SHELL = \[.+)\];$/m, '$1,"', 'missing-shell.js', '"];'],
  ];
  for (const [source, pattern, prefix, file, suffix = ''] of brokenReferences) {
    missingCase(source + ' referencing ' + file + ' fails', app => {
      const target = path.join(app, source);
      const original = fs.readFileSync(target, 'utf8');
      const changed = original.replace(pattern, prefix + file + suffix);
      assert.notStrictEqual(changed, original, 'could not plant reference in ' + source);
      fs.writeFileSync(target, changed);
      return file;
    });
  }
  missingCase('removing the demo manifest fails', app => {
    fs.unlinkSync(path.join(app, 'try', 'manifest.json'));
    return 'try/manifest.json';
  }, 'live');

  test('the subprocess fails for a non-fake TEST json in playtest', () => withTempDeploy(tmp => {
    const file = 'n73-subprocess-TEST.json';
    writeDemo(path.join(tmp, 'playtest', 'app'), file, '{"people":[]}');
    const output = validate(tmp, 1);
    assert(output.includes('  ok   ' + liveName + '\n'), 'missing clean live result');
    assert(output.includes('  FAIL ' + playtestName + '\n       playtest: try/ json is not marked fake: ' + path.join('try', file)),
      'missing playtest fake flag diagnostic');
  }, true));
}

console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0);

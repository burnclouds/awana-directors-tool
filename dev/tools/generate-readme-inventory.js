// Regenerate the README inventories from this checkout. Pass --check to verify without writing.
const fs = require('fs');
const path = require('path');

const command = 'node dev/tools/generate-readme-inventory.js';

function blockRange(readme, name) {
  const start = '<!-- ' + name + ':start -->';
  const end = '<!-- ' + name + ':end -->';
  for (const marker of [start, end]) {
    if (readme.split(marker).length !== 2) {
      throw new Error('README.md must contain exactly one ' + marker + ' marker.');
    }
  }
  const from = readme.indexOf(start) + start.length;
  const to = readme.indexOf(end);
  if (from > to) throw new Error('README.md has out-of-order ' + name + ' markers.');
  return { from, to };
}

function filenames(dir, suffix) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(suffix))
    .map(entry => entry.name)
    .sort();
}

function scriptSources(html) {
  const sources = [];
  const uncommented = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const tag of uncommented.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script\s*>/gi)) {
    const src = /\ssrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>\x60]+))/i.exec(tag[1]);
    if (src) sources.push(src[1] || src[2] || src[3]);
  }
  return sources;
}

function renderReadme(root, readme) {
  const tests = blockRange(readme, 'test-inventory');
  const scripts = blockRange(readme, 'script-inventory');
  if (tests.to >= scripts.from && scripts.to >= tests.from) {
    throw new Error('README.md inventory markers overlap.');
  }

  const appDir = path.join(root, 'dev', 'app');
  const testFiles = filenames(path.join(appDir, 'test'), '.test.js');
  const pageScripts = scriptSources(fs.readFileSync(path.join(appDir, 'index.html'), 'utf8'));
  const pageFiles = new Set(pageScripts.map(src => src.split(/[?#]/)[0].replace(/^\.\//, '')));
  const otherScripts = filenames(appDir, '.js').filter(file => !pageFiles.has(file));
  const list = files => files.map(file => '- `' + file + '`');
  const blocks = [
    { ...tests, lines: list(testFiles.map(file => 'test/' + file)) },
    { ...scripts, lines: [
      '### Page scripts in load order', '', ...list(pageScripts), '',
      '### Other top-level app scripts', '', ...list(otherScripts)
    ] }
  ];

  let rendered = readme;
  for (const { from, to, lines } of blocks.sort((a, b) => b.from - a.from)) {
    const newline = readme.startsWith('\r\n', from) ? '\r\n' : '\n';
    const body = ['', '', ...lines, '', ''].join(newline);
    rendered = rendered.slice(0, from) + body + rendered.slice(to);
  }
  return rendered;
}

function updateReadme(root, { check = false } = {}) {
  const file = path.join(root, 'README.md');
  const readme = fs.readFileSync(file, 'utf8');
  const rendered = renderReadme(root, readme);
  if (rendered === readme) return false;
  if (check) throw new Error('README inventories are out of date. Run ' + command);
  fs.writeFileSync(file, rendered);
  return true;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  try {
    if (args.length && (args.length !== 1 || args[0] !== '--check')) {
      throw new Error('Usage: ' + command + ' [--check]');
    }
    const updated = updateReadme(path.resolve(__dirname, '../..'), { check: args[0] === '--check' });
    console.log(updated ? 'README inventories updated.' : 'README inventories are up to date.');
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}

module.exports = { updateReadme };

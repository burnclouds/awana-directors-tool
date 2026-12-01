#!/usr/bin/env node
// 1.0.1 — generate the allowlist for portable location codes.
const fs = require('node:fs');
const path = require('node:path');
const acorn = require(require.resolve('acorn', { paths: [require.resolve('terser')] }));
const app = path.resolve(__dirname, '../app');
const output = 'location-registry.js';
const hole = '\0';
const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

const owners = {
  'app-calendar-maker.js': ['calendar'], 'app-options.js': ['options'],
  'app-person.js': ['person'], 'app-reports.js': ['reports'],
  'app-stats.js': ['stats'], 'app-store.js': ['store'], 'app-teamgrid.js': ['games'],
  'app-todo.js': ['todo'], 'app-tools.js': ['debug'], 'app-help.js': ['help']
};
// Shared renderers are assigned at their source, according to where their markup is mounted.
const shared = {
  'app.js': {
    renderRoster: ['roster'], rosterHead: ['roster'], rosterBody: ['roster'],
    columnsHtml: ['options', 'debug'], keptHtml: ['options'],
    renderTeams: ['games'], scheduleHtml: ['games'], renderUniforms: ['uniforms'],
    renderCalendar: ['calendar'], lessonsGrid: ['calendar']
  },
  'app-season.js': {
    absencePanel: ['attend'], renderAttend: ['attend'], renderGames: ['games'],
    announceSection: ['awards'], handOutSection: ['awards'], ceremonySection: ['awards'], renderAwards: ['awards'],
    renderHistory: ['history'], renderProgress: ['person'], sheetHtml: ['person'],
    paceStrip: ['person'], addSheetMenu: ['person'], startPanel: ['attend', 'awards', 'games', 'person', 'history'],
    myClassBar: ['attend', 'person', 'reports']
  },
  'app-stats.js': {
    build: ['stats', 'reports'], nightBlock: ['stats', 'reports'],
    markUseHtml: ['stats', 'reports', 'store']
  }
};
const sorted = obj => Object.fromEntries(Object.keys(obj).sort().map(key => [key, obj[key]]));

// Tokenize opening tags and their attributes, including quotes, so text inside a
// title or another attribute cannot become an anchor declaration.
function tags(markup, visit) {
  const token = /<!--[\s\S]*?-->|<\/?[a-z][\w:-]*(?:[^<>"']|"[^"]*"|'[^']*')*>/gi;
  for (const match of markup.matchAll(token)) {
    const start = /^<(\/?)([\w:-]+)/.exec(match[0]);
    if (!start) continue;
    const attrs = [];
    const tail = match[0].slice(start[0].length, -1);
    const attribute = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    for (const a of tail.matchAll(attribute)) {
      const name = a[1].toLowerCase();
      if (name === 'id' || name === 'data-loc') {
        const offset = match.index + start[0].length + a.index;
        attrs.push({ name, value: a[2] ?? a[3] ?? a[4], offset, end: offset + a[0].length });
      }
    }
    visit(start[2].toLowerCase(), !!start[1], attrs);
  }
}

function jsMarkup(source, visit) {
  const tree = acorn.parse(source, { ecmaVersion: 'latest' });
  const children = node => Object.values(node).flat().filter(value => value && typeof value.type === 'string');
  const isJoin = node => node.type === 'BinaryExpression' && node.operator === '+';
  function pieces(node) {
    if (isJoin(node)) return [...pieces(node.left), ...pieces(node.right)];
    if (node.type === 'Literal' && typeof node.value === 'string') return [{ text: node.value, start: node.start }];
    if (node.type === 'TemplateLiteral') {
      return node.quasis.flatMap((q, i) => [
        ...(i ? [{ text: hole, dynamic: node.expressions[i - 1] }] : []),
        { text: q.value.cooked, start: q.start }
      ]);
    }
    return [{ text: hole, dynamic: node }];
  }
  function walk(node, functions) {
    if (/Function/.test(node.type) && node.id) functions = [...functions, node.id.name];
    if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression' &&
        !node.left.computed && node.left.object.name === 'App') functions = [...functions, node.left.property.name];
    if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier') functions = [...functions, node.id.name];
    if (isJoin(node) || node.type === 'TemplateLiteral' || (node.type === 'Literal' && typeof node.value === 'string')) {
      const parts = pieces(node);
      let end = 0;
      for (const part of parts) { part.offset = end; end += part.text.length; }
      visit(parts.map(part => part.text).join(''), offset => {
        const part = parts.find(p => offset >= p.offset && offset < p.offset + p.text.length);
        return part && part.start !== undefined ? part.start + offset - part.offset : node.start;
      }, parts, functions);
      for (const part of parts) if (part.dynamic && part.dynamic !== node) walk(part.dynamic, functions);
    } else children(node).forEach(child => walk(child, functions));
  }
  walk(tree, []);
}

function build(files) {
  const registry = {}, declarations = new Map();
  const add = (tabs, attr, place, computed) => {
    const { name, value } = attr;
    if (name === 'id' && (computed || !value || !/^[A-Za-z0-9_.:-]+$/.test(value))) return;
    if (name === 'data-loc') {
      if (computed || !value) throw new Error(place + ': data-loc requires a complete literal value');
      const prefix = value.split('.')[0];
      if (!own(registry, prefix)) throw new Error(place + ': unknown data-loc tab prefix ' + prefix);
      if (!/^[a-z]+\.[A-Za-z][\w.-]*$/.test(value)) throw new Error(place + ': invalid data-loc key ' + value);
      if (!tabs.includes(prefix)) throw new Error(place + ': data-loc prefix does not match its renderer or enclosing tab');
    }
    for (const tab of tabs) {
      if (!own(registry, tab)) continue;
      const tag = tab + '/' + value;
      if (declarations.has(tag)) throw new Error(place + ': duplicate key ' + tag + ' (first at ' + declarations.get(tag) + ')');
      declarations.set(tag, place);
      Object.defineProperty(registry[tab], value, { value: name, enumerable: true });
    }
  };
  const html = files['index.html'].replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, text => text.replace(/[^\n]/g, ' '));
  const sections = [];
  const lineAt = (source, offset) => source.slice(0, offset).split('\n').length;
  tags(html, (tag, closing, attrs) => {
    if (tag === 'section') {
      if (closing) { sections.pop(); return; }
      const id = attrs.find(a => a.name === 'id');
      const tab = /^tab-([a-z]+)$/.exec(id?.value);
      if (tab && !own(registry, tab[1])) registry[tab[1]] = {};
      sections.push(tab ? tab[1] : sections.at(-1));
    }
    if (!closing) for (const attr of attrs) add(sections.at(-1) ? [sections.at(-1)] : [], attr, 'index.html:' + lineAt(html, attr.offset), false);
  });

  for (const file of Object.keys(files).sort()) {
    if (!file.endsWith('.js') || file === output) continue;
    const source = files[file];
    jsMarkup(source, (markup, position, parts, functions) => {
      const tabs = functions.map(name => shared[file]?.[name]).filter(Boolean).at(-1) || owners[file] || [];
      tags(markup, (tag, closing, attrs) => {
        if (closing) return;
        for (const attr of attrs) {
          const place = file + ':' + lineAt(source, position(attr.offset));
          const part = parts.find(p => attr.offset >= p.offset && attr.offset < p.offset + p.text.length);
          const computed = attr.end > part.offset + part.text.length || attr.value?.includes(hole);
          add(tabs, attr, place, computed);
        }
      });
      // An injected attribute name is outside the registry. An explicitly written
      // data-loc name must be complete even if the rest of its tag is fragmented.
      if (/^\s*data-loc\s*=|<[a-z][^<>]*\bdata-loc\s*=[^<>]*$/i.test(markup)) {
        throw new Error(file + ':' + lineAt(source, position(markup.lastIndexOf('data-loc'))) + ': data-loc requires a complete literal attribute');
      }
    });
  }
  return sorted(Object.fromEntries(Object.entries(registry).map(([tab, entries]) => [tab, sorted(entries)])));
}

function render(registry) {
  return `(this.AwanaVersions = this.AwanaVersions || {})['location-registry.js'] = '1.0.1';
// Generated by dev/tools/generate-location-registry.js.
(function (root) {
  const registry = ${JSON.stringify(registry, null, 2).replace(/\n/g, '\n  ')};
  Object.values(registry).forEach(Object.freeze);
  Object.freeze(registry);
  if (typeof module === 'undefined') root.LocationRegistry = registry;
  else module.exports = registry;
})(this);
`;
}

function check(current, expected) {
  if (current === expected) return;
  const actualLines = current.split('\n'), expectedLines = expected.split('\n');
  const i = actualLines.findIndex((line, index) => line !== expectedLines[index]);
  const line = (i === -1 ? actualLines.length : i) + 1;
  throw new Error(output + ':' + line + ' is stale. Run node dev/tools/generate-location-registry.js.');
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== '--check')) throw new Error('Usage: generate-location-registry.js [--check]');
    const files = fs.readdirSync(app).filter(f => f === 'index.html' || (f.endsWith('.js') && f !== output));
    const expected = render(build(Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(app, f), 'utf8')]))));
    const dest = path.join(app, output);
    if (args.length) check(fs.existsSync(dest) ? fs.readFileSync(dest, 'utf8') : '', expected);
    else fs.writeFileSync(dest, expected);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
module.exports = { build, check };

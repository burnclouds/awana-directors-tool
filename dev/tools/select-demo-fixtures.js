// Stage the files named by the demo manifest for make-deploy.sh.
const fs = require('fs');
const path = require('path');

function selectDemoFixtures(fixtureDir, stageDir) {
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(fixtureDir, 'demo', 'manifest.json'), 'utf8'));
  } catch {
    throw new Error('cannot read demo/manifest.json as JSON');
  }
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error('demo/manifest.json must contain a JSON object');
  }

  const { data, export: baseline, import: sampleImport = '' } = manifest;
  const selected = { data, export: baseline, import: sampleImport };
  const seen = new Set();
  fs.mkdirSync(stageDir);
  for (const [role, name] of Object.entries(selected)) {
    if (role === 'import' && name === '') continue;
    const extension = role === 'data' ? '.json' : '.csv';
    if (typeof name !== 'string' || /[/\\\x00-\x1f\x7f]/.test(name) ||
        !name.includes('TEST') || !name.endsWith(extension)) {
      throw new Error('demo ' + role + ' must name a TEST ' + extension + ' basename');
    }
    if (seen.has(name)) throw new Error('demo roles must name distinct files');
    seen.add(name);

    let fd, content;
    try {
      const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs.constants;
      fd = fs.openSync(path.join(fixtureDir, name), O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
      if (!fs.fstatSync(fd).isFile()) throw new Error('not a regular file');
      content = fs.readFileSync(fd);
    } catch {
      throw new Error('demo ' + role + ' must reference an existing regular, non-symlink file');
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }

    if (role === 'data') {
      let data;
      try {
        data = JSON.parse(content.toString('utf8'));
      } catch {
        throw new Error('demo data is not valid JSON');
      }
      if (data?.fake !== true) throw new Error('demo data is not marked "fake": true');
    }
    fs.writeFileSync(path.join(stageDir, name), content);
  }
  fs.writeFileSync(path.join(stageDir, 'manifest.json'), JSON.stringify(selected) + '\n');
}

try {
  selectDemoFixtures(process.argv[2], process.argv[3]);
} catch (error) {
  console.error('Demo fixture selection failed: ' + error.message);
  process.exitCode = 1;
}

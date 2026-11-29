// Planning Center credentials, shared by the deploy content check and the names check (check-docs-for-names.js).
// The personal access token has the pco_pat_ prefix. The secret itself is read from the credentials file outside
// the repository (PC_CREDENTIALS_FILE, or ~/projects/awana/PlanningCenterAPI.txt) and is never printed or stored.
// A matching line is reported by file and line number only.
const fs = require('fs'), os = require('os'), path = require('path');

const TOKEN = /pco_pat_[A-Za-z0-9]{10,}/;
const ACCESS_TOKEN = /access_token["']?\s*[:=]\s*["'][A-Za-z0-9._-]{20,}/;

function credentialsFile() {
  return process.env.PC_CREDENTIALS_FILE || path.join(os.homedir(), 'projects', 'awana', 'PlanningCenterAPI.txt');
}

// The value on the line after "Secret:" in the credentials file, or '' when there is none or it cannot be read.
function secret() {
  try {
    const lines = fs.readFileSync(credentialsFile(), 'utf8').split('\n').map(s => s.trim());
    const at = lines.findIndex(line => /^Secret:?$/i.test(line));
    return at >= 0 && lines[at + 1] ? lines[at + 1] : '';
  } catch (e) {
    return '';
  }
}

// True when a line holds a credential. The value is never returned.
function matches(line, knownSecret = secret()) {
  return TOKEN.test(line) || ACCESS_TOKEN.test(line) || (!!knownSecret && line.includes(knownSecret));
}

module.exports = { TOKEN, ACCESS_TOKEN, credentialsFile, secret, matches };

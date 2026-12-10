// N78: inspect the Pages workflow and run its outcome and summary scripts locally.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { test } = require('node:test');
const { promisify } = require('node:util');

const exec = promisify(execFile);

const workflow = fs.readFileSync(path.resolve(__dirname, '../../../.github/workflows/pages.yml'), 'utf8');

// Read only the indentation and scalar mappings used by this workflow.
function block(source, indent, heading) {
  const prefix = ' '.repeat(indent);
  const lines = source.split('\n');
  const start = lines.indexOf(prefix + heading);
  assert.notEqual(start, -1, 'Missing block: ' + heading);
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() && !line.startsWith(prefix + ' ')) break;
    body.push(line);
  }
  return body.join('\n');
}

function fields(source, indent) {
  const pattern = new RegExp('^ {' + indent + '}([\\w-]+): (.+)$', 'gm');
  return Object.fromEntries(Array.from(source.matchAll(pattern), match => match.slice(1)));
}

function steps(job) {
  return block(job, 4, 'steps:').split(/^ {6}- /m).slice(1);
}

function step(jobSteps, header) {
  const matches = jobSteps.filter(body => body.split('\n')[0] === header);
  assert.equal(matches.length, 1, 'Expected one step: ' + header);
  return matches[0];
}

function script(body) {
  return block(body, 8, 'run: |').split('\n').map(line => line.slice(10)).join('\n');
}

async function runScript(body, options) {
  try {
    await exec('sh', ['-e', '-c', script(body)], options);
    return 0;
  } catch (error) {
    if (typeof error.code !== 'number') throw error;
    return error.code;
  }
}

const jobs = block(workflow, 0, 'jobs:');
const testJob = block(jobs, 2, 'test:');
const deployJob = block(jobs, 2, 'deploy:');
const deploySteps = steps(deployJob);
const attemptIds = ['deployment', 'deployment_retry_1', 'deployment_retry_2'];
const attemptEnv = ['FIRST', 'RETRY_1', 'RETRY_2'];
const result = step(deploySteps, 'id: deploy_result');
const summary = step(deploySteps, 'name: Record this deploy');

test('only the deploy job has Pages and OIDC write permissions', () => {
  assert.doesNotMatch(workflow, /^permissions:/m);
  assert.deepEqual(fields(block(testJob, 4, 'permissions:'), 6), { contents: 'read' });
  assert.deepEqual(fields(block(deployJob, 4, 'permissions:'), 6), {
    contents: 'read', pages: 'write', 'id-token': 'write'
  });
});

test('strict live and playtest checks must pass before deploy', () => {
  const testSteps = steps(testJob);
  const checks = [
    ['run: sh dev/tools/run-tests.sh --node-only', 'live'],
    ['run: node dev/app/test/release-consistency.test.js', 'playtest']
  ];
  for (const [command, channel] of checks) {
    const matches = testSteps.filter(body => body.includes(command));
    assert.equal(matches.length, 1, 'Expected one step: ' + command);
    const check = matches[0];
    assert.deepEqual(fields(block(check, 8, 'env:'), 10), {
      AWANA_STRICT_DEPLOY: '1', AWANA_RELEASE_CHANNEL: channel
    });
    // A playtest build skips the full live set (the channel step decides); the playtest check always runs.
    const condition = (check.match(/^if: (.+)$/m) || [])[1];
    if (channel === 'live') assert.equal(condition, "steps.channel.outputs.kind == 'live'");
    else assert.equal(condition, undefined);
    assert.equal(fields(check, 8)['continue-on-error'], undefined);
  }
  assert.equal(fields(testJob, 4).if, undefined);
  assert.equal(fields(testJob, 4)['continue-on-error'], undefined);
  assert.equal(fields(deployJob, 4).needs, 'test');
  assert.equal(fields(deployJob, 4).if, undefined);
  assert.doesNotMatch(workflow, /github\.ref_name/);
});

test('one upload precedes all three attempts, which reuse it and retry only after failure', () => {
  const upload = step(deploySteps, 'uses: actions/upload-pages-artifact@v3');
  const artifact = 'github-pages-${{ github.run_attempt }}';
  assert.deepEqual(fields(block(upload, 8, 'with:'), 10), { path: 'deploy', name: artifact });
  assert.equal(fields(upload, 8).if, undefined);
  assert.equal(fields(upload, 8)['continue-on-error'], undefined);
  assert.equal(deploySteps.filter(body => /(?:^|\n {8})uses: actions\/upload-pages-artifact@/.test(body)).length, 1);
  assert.equal(deploySteps.filter(body => /(?:^|\n {8})uses: actions\/deploy-pages@/.test(body)).length, 3);

  const firstFailed = "steps.deployment.outcome == 'failure'";
  const bothFailed = firstFailed + " && steps.deployment_retry_1.outcome == 'failure'";
  const conditions = [undefined, firstFailed, bothFailed];
  const attempts = attemptIds.map((id, index) => {
    const body = step(deploySteps, 'id: ' + id);
    const settings = fields(body, 8);
    assert.equal(settings.uses, 'actions/deploy-pages@v4');
    assert.equal(settings.if, conditions[index]);
    assert.equal(settings['continue-on-error'], index < 2 ? 'true' : undefined);
    assert.equal(fields(block(body, 8, 'with:'), 10).artifact_name, artifact);
    return body;
  });
  const firstWait = step(deploySteps, 'name: Wait before retrying the deploy');
  const lastWait = step(deploySteps, 'name: Wait before the last retry');
  assert.deepEqual(fields(firstWait, 8), { if: firstFailed, run: 'sleep 60' });
  assert.deepEqual(fields(lastWait, 8), { if: bothFailed, run: 'sleep 180' });
  const sequence = [upload, attempts[0], firstWait, attempts[1], lastWait, attempts[2], result, summary];
  const positions = sequence.map(body => deploySteps.indexOf(body));
  assert.deepEqual(positions, positions.slice().sort((a, b) => a - b));
});

test('the result binds each attempt to its own URL and gates the deploy record', () => {
  assert.equal(fields(result, 8).if, 'always()');
  const bindings = fields(block(result, 8, 'env:'), 10);
  for (const [index, id] of attemptIds.entries()) {
    assert.equal(bindings[attemptEnv[index] + '_OUTCOME'], '${{ steps.' + id + '.outcome }}');
    assert.equal(bindings[attemptEnv[index] + '_URL'], '${{ steps.' + id + '.outputs.page_url }}');
  }
  assert.equal(fields(block(deployJob, 4, 'environment:'), 6).url, '${{ steps.deploy_result.outputs.page_url }}');
  assert.equal(fields(summary, 8).if, "steps.deploy_result.outcome == 'success'");
  assert.deepEqual(fields(block(summary, 8, 'env:'), 10), {
    ATTEMPT: '${{ steps.deploy_result.outputs.attempt }}',
    PAGE_URL: '${{ steps.deploy_result.outputs.page_url }}',
    COMMIT: '${{ github.sha }}',
    TESTS: '${{ needs.test.result }}'
  });
  assert.equal(Array.from(workflow.matchAll(/GITHUB_STEP_SUMMARY/g)).length, 1);
});

const scenarios = [
  { name: 'first success', outcomes: ['success', 'skipped', 'skipped'], winner: 0 },
  { name: 'first retry succeeds', outcomes: ['failure', 'success', 'skipped'], winner: 1 },
  { name: 'last retry succeeds', outcomes: ['failure', 'failure', 'success'], winner: 2 },
  { name: 'all attempts fail', outcomes: ['failure', 'failure', 'failure'] },
  { name: 'upload fails and all attempts are skipped', outcomes: ['skipped', 'skipped', 'skipped'] },
  { name: 'winning attempt has an empty URL', outcomes: ['failure', 'success', 'skipped'], emptyUrl: 1 }
];

for (const { name, outcomes, winner, emptyUrl } of scenarios) {
  test(name, async t => {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-workflow-'));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    const outputFile = path.join(cwd, 'output');
    const summaryFile = path.join(cwd, 'summary');
    fs.writeFileSync(outputFile, '');
    fs.writeFileSync(summaryFile, '');
    const env = { ...process.env, GITHUB_OUTPUT: outputFile, GITHUB_STEP_SUMMARY: summaryFile };
    const urls = attemptIds.map((id, index) => index === emptyUrl ? '' : 'https://example.invalid/' + id);
    for (const [index, prefix] of attemptEnv.entries()) {
      env[prefix + '_OUTCOME'] = outcomes[index];
      env[prefix + '_URL'] = urls[index];
    }

    const status = await runScript(result, { cwd, env });
    const output = fs.readFileSync(outputFile, 'utf8');
    if (winner === undefined) {
      assert.equal(status, 1);
      assert.equal(output, '');
      assert.equal(fs.readFileSync(summaryFile, 'utf8'), '');
      return;
    }

    assert.equal(status, 0);
    assert.equal(output, 'attempt=' + attemptIds[winner] + '\npage_url=' + urls[winner] + '\n');
    const outputs = Object.fromEntries(output.trim().split('\n').map(line => line.split('=')));
    fs.mkdirSync(path.join(cwd, 'deploy/app'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'deploy/app/index.html'), [
      '<meta name="app-version" content="1.2.3">',
      '<meta name="app-build" content="sample-build">',
      '<meta name="app-source" content="sample-source">'
    ].join('\n'));
    await exec('sh', ['-e', '-c', script(summary)], {
      cwd,
      env: { ...env, ATTEMPT: outputs.attempt, PAGE_URL: outputs.page_url, COMMIT: 'sample-commit', TESTS: 'success' }
    });
    assert.deepEqual(fs.readFileSync(summaryFile, 'utf8').trim().split('\n'), [
      '## Deploy record',
      '- Attempt: ' + attemptIds[winner],
      '- URL: ' + urls[winner],
      '- Commit: sample-commit',
      '- Version: 1.2.3',
      '- Build: sample-build',
      '- Built from: sample-source',
      '- Node tests (test job): success'
    ]);
  });
}

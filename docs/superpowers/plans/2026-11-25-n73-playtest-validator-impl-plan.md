# N73 implementation plan

Base the change on `public` at `ff445aa`. Run the existing content and privacy rules on `deploy/app` and `deploy/playtest/app`. Report the affected channel on failure and exit 1. The validator is identical on `playtest`, and that branch’s `playtest-channel.test.js` has no dependency on the validator or its deployment paths.

## Files and current line ranges

| File and lines | Change |
| --- | --- |
| `dev/app/test/deploy-contents.test.js:1–6` | Update the header for both channels, add `spawnSync`, and let the test harness print a lowercase `skip` for an absent playtest channel using the convention in `release-consistency.test.js:6`. Keep the reason for each failure on the first message line because the harness prints only that line. |
| `dev/app/test/deploy-contents.test.js:36–37` | Default to the repository’s `deploy/` root and accept `DEPLOY_CONTENTS_ROOT` for subprocess tests. Add `checkDeploy(root)` returning `{ live, playtest }`. Call the existing `problems(app)` for each app directory. Return a live problem when `app/` is missing, `'absent'` when `playtest/` is missing, and a playtest problem when `playtest/` exists without an `app/` directory. Preserve the live test name `the committed deploy/ folder is clean` and add `the committed deploy/playtest folder is clean`. Prefix diagnostics with `live:` or `playtest:`. |
| `dev/app/test/deploy-contents.test.js:39–54` | Replace the single-app fixture helper with temporary deploy roots and run the seven existing cases for both channels. Add layout and subprocess tests before the existing summary and exit. When the root override is set, register only the two clean-tree checks so subprocesses cannot recurse. |
| `README.md:339` | Update the test-list comment to say the validator covers live and playtest. |

Preserve the rule implementation and messages at `dev/app/test/deploy-contents.test.js:7–35`, including the `try/` scope for email, invented domains, and phone checks. The implementation is test-only, with the README line documenting coverage. Regeneration of `deploy/` is outside N73.

## Tests to add

- Validate both repository app trees through the normal entry point. Expect one `ok` line per channel when both are present.
- Run each existing planted case against live and playtest in separate temporary deploy roots. Cover a stray app file, a fixture without `TEST` in its filename, a TEST JSON without `fake: true`, a disallowed email domain, a phone-shaped value outside `555-01xx`, a Drive secret marker, and an unstamped service worker. Assert the existing diagnostic in the planted channel and an empty problem list in the other. Copy the real deployment directories into temporary roots, using a copy of the live app as the playtest fixture when the playtest app is unavailable. Create `try/` as needed, use only invented inputs, and put both copying and planting inside `try`/`finally` cleanup.
- Cover a missing live app as a live failure. Cover an absent `playtest/` with a passing live check, an explicit lowercase `skip`, and exit 0, including with `AWANA_STRICT_DEPLOY=1`. Cover `playtest/` without `app/` as a playtest failure with exit 1, and `playtest/app/` without `try/` as a pass. Keep the runner’s `SKIP: needs real files` marker out of validator output.
- Use `process.execPath` and `spawnSync` to invoke the same test file against a temporary root via `DEPLOY_CONTENTS_ROOT`. Plant a non-fake TEST JSON in the copied playtest `try/` directory. Require a clean live result, exit 1, and a `playtest:` diagnostic identifying the planted file and its missing fake flag.

## Commands during implementation

From the repository root, run only the closest test file before and after the change.

```sh
node dev/app/test/deploy-contents.test.js
AWANA_STRICT_DEPLOY=1 node dev/app/test/deploy-contents.test.js
```

Repeat both invocations in a temporary `git archive HEAD` export with the edited test copied over. This exercises the committed layout, which lacks the ignored playtest demo files, manifest, and PNG icons. In that temporary copy, point playtest at live once to confirm the planted playtest cases and subprocess assertion fail, then restore the test and rerun it. Remove the temporary export after verification.

## Decisions for the design lead

- Bring back any change to rules, allowlists, regexes, or messages, including wider email or phone scanning (D3) or a cross-channel file guard (D5, scoped to N74 by default).
- Bring back any proposal to require the playtest tree under strict mode, replace the environment override, or export the checker as a module.
- Bring back any dependency on build scripts, Pages, the runner, or `.gitignore`. The missing tracked playtest assets are D1. Names-check tooling and process decisions belong to N75.

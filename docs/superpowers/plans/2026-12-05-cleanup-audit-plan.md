# Cleanup audit fix plan (2026-12-05)

Source: the 2026-12-05 cleanup review (Astra). Each finding was checked against the code at `1a4d870` on local `public` (clean tree). Line numbers are from that commit.

Rules that apply to every step (from `AGENTS.md`):

- Tests: run only the named test file(s) or `--node-only` while working. No full suite unless the owner confirms, and only before a commit.
- Do not commit or push unless the owner asks. Run the names check before any push.
- Do not add a new top heading to `CHANGELOG.md`. `release-consistency.test.js` requires the top heading to be the live version, so a top `Unreleased` entry would fail it. Changelog entries for this work wait for the next owner-authorized release build.
- Do not rebuild `deploy/` (`make-deploy.sh`). Publishing needs owner authorization.
- **ESCALATE** marks steps that touch privacy, data safety or a release/security gate. Per `AGENTS.md` Model Selection, use the stronger model for these and get Opus review of the diff before the checkpoint.

## Verification of the review findings

| Finding | Result |
|---|---|
| H1 test prints roster details | Confirmed. `dev/app/test/test.js:92` prints the full names of no-photo people. `:93` prints names and the first 60 characters of medical text. The file is not `*.test.js`, so the runner never runs it, and it requires an export argument (no default fixture). The `AGENTS.md:25` citation is the naming rule only; `AGENTS.md` needs no change. |
| H2 partial run earns a sweep record | Confirmed. `run-tests.sh:95` checks `fail`, `skip`, `nodeonly`, strict mode and a clean tree, but not `filter`, `changed` or `total`. A filter that matches nothing gives 0/0/0 and records. A filter that matches one node test also records. The local `.git/hooks/pre-push` (untracked) trusts the record. |
| H3 Pages checks only one channel | Confirmed. `pages.yml:32` picks `live` on a `main` push (the `playtest` branch test is now dead). `:49` uploads all of `deploy/`, including `deploy/playtest/`. |
| H4 README overpromises backups | Confirmed. `README.md:30` says every save is a new file. Drive defaults to in-place saves (`app-drive.js:24`, `:27`); `:15` describes both styles. |
| M1 N71/N72 index rows | Confirmed. `docs/handoff.md:10-11` name `playtest` / `n-backlog-integration`. That worktree no longer exists (`git worktree list` shows only `database` on `public`). **Corrected:** `BACKLOG.md:16` is already current and needs no change. The N71/N72 task files keep the old line. `AGENTS.md` forbids writing another task's file, so only the index rows change here. |
| M2 misplaced release notes | Confirmed. `CHANGELOG.md:512` ("Also in the next version: 1.50.25 notes") and `:519` ("1.50.24 notes") sit inside `## 1.50.22` (`:503`), while `## 1.50.25` and `## 1.50.24` exist at `:487` and `:493`. **Corrected:** the 1.51.28c heading cannot simply say "live" in place of "built". `release-consistency.test.js:35-36` uses `built` in the top heading to turn the local deploy check on, so dropping that word would loosen a gate. |
| L1 doc indexes | Partly confirmed. `BACKLOG.md:3` omits `BACKLOG-done-2026-11-29.md` and `BACKLOG-done-2026-11-25.md`; both exist. **Corrected:** moving the N78/N81/N82 plan would break links in three closed task files (`docs/handoff/N78-…`, `N81-…`, `N82-…`), which `AGENTS.md` says not to write. About 30 other plans in `docs/superpowers/plans/` also look carried out. Plan retirement is listed under owner decisions instead. |
| L2 `fieldText` dead | Confirmed. `dev/app/app-pc-roster.js:37` is the only occurrence in `dev/app`. |

## Step 1: privacy. Retire `test.js` as a behavior test (H1). ESCALATE (privacy)

Files:

- `dev/app/test/test.js` → rename with `git mv` to `dev/app/test/pc-import-merge.test.js`.
  - Line 1: change the usage line to `node test/pc-import-merge.test.js [<export.csv>] [<calendar.csv> [<rotation.csv>]]`, and say that with no argument it uses the invented TEST export.
  - Line 6: default to the TEST fixture when no argument is given, the same way `roster.test.js:7` does: `process.argv[2] || path.join(__dirname, '..', '..', 'test-data', '20261028 -- demo-club-2026-27 TEST.csv')`.
  - Lines 86-93: delete the `console.log` calls on lines 89, 92 and 93. If the `med` and `nop` values are still wanted, replace them with assertions that print nothing per person, for example `assert(med.length > 0)`. No name, medical text or photo flag may reach stdout.
  - Line 111: drop the `uniform rows` log, or keep it as an aggregate count only.
  - Line 133: replace `console.log('OK')` with a result line in the `N passed, 0 failed` form, so that `no-args.test.js` and the runner both see a pass.
  - If any assertion depends on the real export and fails on the TEST fixture (for example the `T&T shirt` column at `:30`, or the rename candidate at `:70`), fix the fixture expectation or guard the assertion. Do not loosen what it checks on a real export. Record each case in the handoff file.
- `dev/app/test/no-args.test.js:9`: add `'pc-import-merge'` to the list.
- `README.md:93`: change to `node test/pc-import-merge.test.js [<export.csv>]` and keep the comment. Then run `node dev/tools/generate-readme-inventory.js` to add the file to the inventory.
- `dev/tools/make-test-export.js:106` and `dev/test-data/TEST-CASES.md:47`: change `test/test.js` to `test/pc-import-merge.test.js`. Make the same text change in both files so that the generator output stays identical.

Acceptance:

- With no arguments, `node dev/app/test/pc-import-merge.test.js` passes on the TEST fixture.
- `grep -n "console.log" dev/app/test/pc-import-merge.test.js` shows no output that includes `fullName`, `medicalText` or `noPhotos`.
- `dev/app/test/test.js` no longer exists, and nothing tracked refers to `test/test.js`: `git grep -n "test/test\.js"` is empty.

Tests: `sh dev/tools/run-tests.sh pc-import-merge`, `sh dev/tools/run-tests.sh no-args`, `sh dev/tools/run-tests.sh docs-in-step`, and `node dev/tools/generate-readme-inventory.js --check`.

## Step 2: release gate. Record a sweep only after a real full run (H2). ESCALATE (release/security gate)

File: `dev/tools/run-tests.sh`.

- Lines 93-95: add `[ -z "$filter" ] && [ "$changed" = 0 ] && [ "$total" -gt 0 ] && [ "$ok" = "$total" ]` to the record condition. Update the line 93-94 comment to name the new conditions.
- Optional hardening: compare `total` with `ls "$app/test"/*.test.js | wc -l` before the filter, so a run with fewer files cannot record.

New test: `dev/app/test/run-tests-sweep-record.test.js` (node only).

- Make a temporary local `git clone` of the repo so the tree is clean, set `PROGRESS` to a temporary file, and run its `dev/tools/run-tests.sh` with `AWANA_STRICT_DEPLOY=1`:
  1. with the filter `zzz-no-such-test`;
  2. with a filter that matches one quick node test, such as `versions.test`;
  3. with `--changed` after touching one file under `dev/app` in the clone.
- In each case, assert that `git -C <clone> rev-parse --git-path awana-last-sweep` does not exist after the run.
- Do not run the full suite to prove the positive case. Read the new condition in review.

Acceptance: all three runs leave no record. An unfiltered full run with no skips and no failures still records; the owner confirms this at the next authorized full sweep.

Tests: `sh dev/tools/run-tests.sh run-tests-sweep-record`.

Note (untracked, owner's machine): `.git/hooks/pre-push:21` runs the strict node check for the live channel only. Tell the owner that it could add a `AWANA_RELEASE_CHANNEL=playtest` run, to match Step 3. Do not edit the hook without the owner's OK.

## Step 3: release gate. Check both channels before Pages uploads both (H3). ESCALATE (release gate)

File: `.github/workflows/pages.yml`.

- Line 32: replace the dead `github.ref_name == 'playtest'` expression with `AWANA_RELEASE_CHANNEL: live`. The comment at `:31` changes to match.
- After the step at `:28-32`, add a step in the `test` job: `run: node dev/app/test/release-consistency.test.js` with `env: AWANA_STRICT_DEPLOY: 1` and `AWANA_RELEASE_CHANNEL: playtest`. A failure there blocks `deploy` through `needs: test`.

File: `dev/app/test/pages-workflow.test.js`.

- In or next to the test at `:74`, assert that:
  - the node-tests step sets `AWANA_RELEASE_CHANNEL` to `live`;
  - a separate test-job step runs `release-consistency.test.js` with `AWANA_STRICT_DEPLOY: 1` and `AWANA_RELEASE_CHANNEL: playtest`;
  - no step uses `github.ref_name`.

Acceptance:

- The workflow test passes.
- Run locally against the committed `deploy/`, both of these pass (3 checks each): `AWANA_STRICT_DEPLOY=1 AWANA_RELEASE_CHANNEL=live node dev/app/test/release-consistency.test.js` and the same command with `playtest`.

Tests: `sh dev/tools/run-tests.sh pages-workflow`, `sh dev/tools/run-tests.sh release-consistency` (run it once with each channel set).

## Step 4: data safety wording. README backup statement (H4). ESCALATE (data safety guidance; owner reviews the wording)

File: `README.md:30`. Replace "so every save is a new file and the older ones are automatic backups" with three distinct cases:

1. **Download data file** writes a new dated file each time, and older downloads stay as backups.
2. **Google Drive, "one file" (the default):** the same Drive file is updated in place. Earlier copies exist only as Drive's own version history.
3. **Google Drive, dated:** each save is a new dated file on Drive.

Keep "Always open the newest" for downloads. For Drive in-place saves, say to open the Drive file.

Check the wording against `app-drive.js:15-27` and `docs/reference/GOOGLE-DRIVE.md`. If `GOOGLE-DRIVE.md` says the same thing as the old README line, fix it in the same step.

Acceptance: `README.md` no longer says that every save makes a new file, and the three cases match `app-drive.js`.

Tests: `sh dev/tools/run-tests.sh docs-in-step`.

## Step 5: docs. Handoff index rows for N71 and N72 (M1)

File: `docs/handoff.md:10-11`. Change the "Branch and worktree" cell to `public` / `database`, to match row 9 and the current checkout. Keep Stage and State as they are (blocked).

Do not edit `docs/handoff/N71-2026-11-28.md` or `N72-2026-11-28.md`. Note in this task's handoff file that the next N71/N72 session should append a checkpoint with the new location. The branch name depends on owner decision 2 below. If the owner picks `main`, rows 9-11 change together.

Acceptance: no row under `## Open` names `n-backlog-integration`, and `## Detached builds` is still the last section.

Tests: `sh dev/tools/run-tests.sh handoff-dir` and `sh dev/tools/run-tests.sh docs-in-step`.

## Step 6: docs. CHANGELOG nesting and history page (M2)

File: `CHANGELOG.md`.

- Lines 512-517 (the bullets under "Also in the next version: 1.50.25 notes"): move them into `## 1.50.25` (`:487`), before its `Tests:` bullet, and remove the `###` line.
- Lines 519-end of block (the bullets under "1.50.24 notes", up to `## 1.50.21`): move them into `## 1.50.24` (`:493`), before its `Tests:` bullet, and remove the `###` line.
- Where a moved bullet repeats an existing bullet in the target section, keep one copy. Do not reword bullets.
- Line 7: change the heading to `## 1.51.28c (built 2026-12-04, live 2026-12-04, letter update to 1.51.28b)`. Keep `built` (see the verification table) and add `live` to match the preamble at `:5`.

Then regenerate the root history page: `node dev/tools/changelog-html.js version-history.html`. Do not touch `deploy/app/version-history.html` or `deploy/playtest/app/version-history.html`. They update at the next owner-authorized build. Record that the deploy copies now differ from the root copy.

Acceptance:

- No `### Also in the next version` lines remain.
- `changelog-html.test.js` passes, including its "nothing is lost" rule.
- Strict release consistency still passes for both channels.

Tests: `sh dev/tools/run-tests.sh changelog-html`, `AWANA_STRICT_DEPLOY=1 node dev/app/test/release-consistency.test.js` (live and playtest), and `sh dev/tools/run-tests.sh make-deploy.test` in case it compares history copies. If it does, stop and report rather than rebuilding `deploy/`.

## Step 7: docs. Backlog archive list (L1)

File: `BACKLOG.md:3`. Add `docs/retired/BACKLOG-done-2026-11-29.md` and `docs/retired/BACKLOG-done-2026-11-25.md` to the newest-first list, between the `2026-12-02` and `2026-11-22` entries. For the label, use each file's first heading only. Do not copy item text.

Acceptance: every `docs/retired/BACKLOG-done-*.md` file is named on `BACKLOG.md:3`.

Tests: `sh dev/tools/run-tests.sh backlog-open-items` and `sh dev/tools/run-tests.sh docs-in-step`.

## Step 8: dead code. Remove `fieldText` (L2)

File: `dev/app/app-pc-roster.js`.

- Delete lines 37-39.
- Bump line 1 from `'1.0.1'` to `'1.0.2'`. The builder refuses a changed script whose version was not bumped.
- This is a playtest-only script (left out of live by `make-deploy.sh`), so `deploy/playtest/` updates only at the next authorized playtest build.

Acceptance: `git grep -n fieldText dev/app` is empty, and the script still loads.

Tests: `sh dev/tools/run-tests.sh pc-roster` (`pc-roster-links.test.js` and `pc-roster-browser.test.js`; the browser test skips without Playwright), plus `sh dev/tools/run-tests.sh versions`.

## Open owner decisions (not implemented)

1. **Live-version format.** The README (`:466`) allows a bare `1.51.29`. `make-deploy.sh:124` and `release-consistency.test.js:21` require a trailing letter. `versions.test.js:23` accepts either. This decides how the current candidate is promoted.
2. **Which local branches may build.** `AGENTS.md:19` says `main` only. The checkout is `public` (no local `main`), `BACKLOG.md:16` names `public`, and `make-deploy.sh:48-51` still permits playtest builds from the retired `playtest` branch. The answer also sets the branch cell in Step 5.
3. **Private history republication.** `README.md:471` says to republish after every deploy. `BACKLOG.md:56` lists it as undecided.
4. **Retiring carried-out plans** (moved here from L1). Moving `2026-12-04-n78-n81-n82-plan.md` to `docs/retired/plans/`, as `docs/README.md:17` asks, breaks links in the closed N78, N81 and N82 handoff files, and `AGENTS.md` forbids editing another task's file. About 30 older plans in `docs/superpowers/plans/` also look done. The owner can either allow link fixes in closed handoff files or keep plans in place until a bulk retirement.
5. **Pre-push hook channel check** (untracked `.git/hooks/pre-push`): whether to add the playtest strict check (see Step 2).

## Checkpoint and handoff

- Create `docs/handoff/cleanup-audit-2026-12-05.md` with the item (this plan), branch `public` / worktree `database`, earlier notes (none), and a first dated checkpoint in the `AGENTS.md` form:
  - plan;
  - branch and checkpoint commit;
  - changes made;
  - tests run and skipped;
  - open decisions (the five above);
  - next step;
  - files to resume from;
  - the `Codex usage, <date> <time> <zone>:` line.
- Add one line under `## Open` in `docs/handoff.md`: `| [Cleanup audit fixes](handoff/cleanup-audit-2026-12-05.md) | \`public\` / \`database\` | Planned | ready to implement |`. Keep `## Detached builds` last.
- Checkpoint after Step 3 (privacy and release gates done) and again after Step 8. Before the owner asks for a commit, ask the owner whether to run the full sweep. Before any push, run `AWANA_REAL_DATA=<real-data.json> sh dev/tools/names-record.sh`.
- Record any model escalation for Steps 1-4 in the handoff file.

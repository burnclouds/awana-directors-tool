# Cleanup audit fixes

- Item: [2026-12-05 cleanup audit](../superpowers/plans/2026-12-05-cleanup-audit-plan.md), with the owner's supplied Astra support outline and corrections.
- Branch and worktree: `main` / `database`, baseline `1a4d870`.
- Earlier notes: none.

Scope is Steps 1–7. Step 8 remains pending until the source change and its version bump can land with an authorized playtest build.

Owner decisions remain open: live-version format, which branches the builder may accept, private history republication, retiring completed plans, and the pre-push hook's playtest channel check. The owner confirmed this implementation runs on `main`. Astra supplied the escalation planning for Steps 1–4. Sol handles implementation.

## 2026-12-05 — Step 1, import/merge test

- Plan Step 1 on `main` / `database`, HEAD `1a4d870`. The working-tree rename is unstaged because the sandbox has read-only Git metadata.
- Renamed the test, made the tracked TEST CSV the default, suppressed per-person diagnostics and raw errors, counted merge fields individually, checked rename ID without printing it, and updated docs and inventory. The existing T&T header and rename-candidate assertions passed unchanged. Optional reports now account for pagination and check the current teams column order. The rotation CSV round-trip still runs.
- In the branch that runs with a calendar CSV, the attendance date-column count now derives the page count from `R.roomsOf` and `M.room` and expects seven date columns per page. The previous fixed `10 * 7` count independently checked the number of rooms. The new assertion shares room logic with the report, so it is partly circular and checks less.
- Removed the rotation report's `rowspan` checks because the rotation report no longer exists. The teams report header now expects the color column first, even with a saved name-first order.
- Historical files that cite `test/test.js` were kept on purpose.
- The `sleep 30` heartbeat in `dev/tools/run-tests.sh:63` adds about 60 seconds per sweep. The timing fix is deferred.
- Passed: `pc-import-merge` (34 checks), the explicit calendar/rotation invocation with invented auxiliary CSVs (45 checks), `docs-in-step` (11 checks), inventory check, and the active old-path search.
- Blocked: `no-args` reported 0 passed and 4 failed, both via the runner and directly. A restricted child-process probe showed synchronous Node capture returning EPERM and empty stdout/stderr even with exit status 0. No roster output was used to diagnose it. Step 1 stopped with the changes in place. Full-suite and real-export runs skipped.
- Independent Opus review timed out. The five owner decisions above remain open. Resume Step 1 review and rerun `no-args` in an environment with working synchronous child-process capture. Proceed to independent Step 2 in `dev/tools/run-tests.sh`.
Codex usage, 2026-12-05 11:24 EST: weekly reading and reset unavailable.

## 2026-12-05 — Step 2, sweep record

- Plan Step 2 on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Tightened `dev/tools/run-tests.sh` to require an unfiltered strict run, no changed-only selection, a positive file count, and every result passing. The regression test runs the working-copy runner in a temporary Git fixture and restores the changed file before the runner checks the tree. Regenerated the README inventory.
- Passed: `run-tests-sweep-record` (one file, all three partial-run cases), runner syntax check, and inventory check. Skipped: positive full-sweep verification, reserved for the next owner-authorized full run.
- Independent Opus review timed out. The owner decisions above remain open, including whether the local pre-push hook should also check the playtest channel. Resume with Step 3 in `.github/workflows/pages.yml` and `dev/app/test/pages-workflow.test.js`.
Codex usage, 2026-12-05 11:26 EST: weekly reading and reset unavailable.

## 2026-12-05 — Step 3, Pages release checks

- Plan Step 3 on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Pages runs the strict Node suite against live output and a separate strict release-consistency step against playtest. The workflow test checks each channel and strict flag, unconditional execution, and failure blocking deployment.
- Passed: `pages-workflow` (one file), plus strict `release-consistency.test.js` directly for live and playtest (3 checks each). Skipped: hosted Pages execution and full suite.
- Independent Opus review timed out. Owner decisions remain open. Resume with Step 4 in `README.md` and `docs/reference/GOOGLE-DRIVE.md`.
Codex usage, 2026-12-05 11:27 EST: weekly reading and reset unavailable.

## 2026-12-05 — Step 4, backup guidance

- Plan Step 4 on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Updated `README.md` and `docs/reference/GOOGLE-DRIVE.md` to explain Drive's default in-place save, the first Drive save of a local file, dated Drive copies, and preferences stored in the data file. The plan treated local downloads as always dated. `App.saveNow` in `dev/app/app-season.js` and `App.download` in `dev/app/app.js` implement a default one-file local mode with Save As where supported, so the README now describes both local options.
- Passed: `docs-in-step` (11 checks) and README inventory check. Skipped: manual Drive or browser sessions with real files.
- Independent Opus review timed out. Owner wording review and the decisions above remain open. Proceed to Step 5 in `docs/handoff.md`.
Codex usage, 2026-12-05 11:28 EST: weekly reading and reset unavailable.

## 2026-12-05 — Step 5, handoff locations

- Plan Step 5 on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Updated only the location cells for N71, N72, and the related two-version deployment task in `docs/handoff.md`. N71/N72 remain blocked. The next session for each should record the current location in its own task checkpoint.
- Passed: `handoff-dir` (6 checks), `docs-in-step` (11 checks), and the check for the retired worktree under Open and Detached builds last. Full suite skipped.
- Owner decisions remain open. Proceed to Step 6 in `CHANGELOG.md` and root `version-history.html`.
Codex usage, 2026-12-05 11:29 EST: weekly reading and reset unavailable.

## 2026-12-05 — Step 6, changelog and root history

- Plan Step 6 on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Moved the notes under 1.50.25 and 1.50.24, preserving every bullet including both 1.50.25 test notes. Kept the built date in the 1.51.28c heading and added its live date. Regenerated root `version-history.html`. Both deployed history copies differ from the root and will refresh at an authorized build.
- Passed: `changelog-html` (13 checks, including preservation of every public bullet), strict live and playtest release checks (3 each), changelog bullet comparison against HEAD, and the deployed-history comparison. Skipped `make-deploy.test` because it invokes `make-deploy.sh` in temporary copies and the owner prohibited running that script. Full suite skipped.
- Owner decisions remain open. Proceed to Step 7 in `BACKLOG.md`.
Codex usage, 2026-12-05 11:30 EST: weekly reading and reset unavailable.

## 2026-12-05 — Step 7, backlog archive index

- Plan Step 7 on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Added the November 29 and November 25 archives to `BACKLOG.md` in date order, using their first headings as labels.
- Passed: `backlog-open-items` (7 checks), `docs-in-step` (11 checks), `handoff-dir.test.js` after the final index update (6 checks), the archive basename comparison, README inventory check, and `git diff --check`. Full suite and deployment builds skipped.
- Owner decisions remain open. Next, rerun Step 1's `no-args` outside the child-process capture restriction, obtain Opus review for Steps 1–4 and owner wording review for Step 4, and verify a positive sweep record on the next authorized full run. Step 8 stays pending for an authorized playtest build. The root history is ready to propagate to both deployed copies when their builds are authorized.
Codex usage, 2026-12-05 11:31 EST: weekly reading and reset unavailable.

## 2026-12-05 — Follow-up 1, when Drive saving turns on

- Cleanup audit follow-up on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Checked `openPicksRun` and the save-menu handlers in `dev/app/app-drive.js`. Updated `docs/reference/GOOGLE-DRIVE.md` to cover opening any Drive file, including a CSV, and choosing a Drive save option.
- Passed `docs-in-step` with 11 checks. Full suite skipped.
- Next, check the merge counter key set. Owner decisions and review remain open.
Codex usage, 2026-12-05 11:53 EST: weekly reading and reset unavailable.

## 2026-12-05 — Follow-up 2, merge result keys

- Cleanup audit follow-up on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Added an exact key-set check in `dev/app/test/pc-import-merge.test.js`. The first run exposed existing result fields omitted from the counters. Confirmed `ids` and `loose` are export bookkeeping and `kept` is a counter, then included all three in the expected keys and checked `kept` is zero. Failures print only a fixed label.
- Passed `pc-import-merge` with 36 checks on the bundled TEST fixture. Calendar arguments and the full suite were skipped.
- Next, document the Step 1 calendar changes and deferred runner timing. Owner decisions and review remain open.
Codex usage, 2026-12-05 11:53 EST: weekly reading and reset unavailable.

## 2026-12-05 — Follow-up 3, Step 1 audit notes

- Cleanup audit follow-up on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Updated the Step 1 checkpoint with the attendance assertion's reduced coverage, removed rotation report checks, color-first teams header, intentionally retained historical paths, and deferred heartbeat delay.
- Checked the notes against the current test, the former test in HEAD, and the runner. No separate automated test for this handoff-only change.
- Next, verify a positive sweep record in the two-file fixture. The heartbeat fix, owner decisions, and review remain open.
Codex usage, 2026-12-05 11:53 EST: weekly reading and reset unavailable.

## 2026-12-05 — Follow-up 4, positive sweep record

- Cleanup audit follow-up on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Added an unfiltered run in `dev/app/test/run-tests-sweep-record.test.js` that copies the working-copy runner into the existing two-file fixture. The test checks that both files pass, the sweep record contains the unchanged HEAD and a date, and the fixture stays clean.
- Passed `run-tests-sweep-record` with all four subtests (five TAP tests including the parent). The repository full suite was skipped.
- Next, correct save-style help and run strict release consistency for both channels. Verification on an authorized full sweep, the heartbeat fix, and review remain open.
Codex usage, 2026-12-05 11:55 EST: weekly reading and reset unavailable.

## 2026-12-05 — Follow-up 5, save-style help

- Cleanup audit follow-up on `main` / `database`, HEAD `1a4d870`, working-tree checkpoint.
- Confirmed the local `single` default in `dev/app/catalog.js` and the Drive `inplace` default in `dev/app/app-drive.js`. Updated `dev/app/info.js` and `dev/app/app-options.js` to label both defaults and describe separate dated backups without calling them universally safest. Corrected the duplicate default in `dev/app/index.html` and synchronized its generated help section.
- Passed strict `release-consistency.test.js` for live and playtest (3 checks each), `info` (6), and `options` (8). Both strict checks compare version markers, so they passed with the wording retained and version strings unchanged. Browser tests, the repository full suite, and deployment builds were skipped.
- The updated help is ready for review and an authorized playtest build. The live builder separately checks file content and version changes. No save defaults were changed. Step 8, `no-args` wrapper verification, the heartbeat fix, and prior owner decisions and review remain open.
Codex usage, 2026-12-05 11:55 EST: weekly reading and reset unavailable.

## Checkpoint 2026-12-05 (open items)

- Step 8 done: removed the unused `fieldText` helper from `dev/app/app-pc-roster.js` and bumped it to 1.0.2 (playtest-only script). Playtest candidate build 4 (`1.51.29-playtest.4`). `git grep fieldText -- dev/app` is empty. Tests: pc-roster (1 ok, 1 skipped for the Playwright browser check), versions 5/5, release-consistency 3/3 for both channels.
- Heartbeat done: `dev/tools/run-tests.sh` now polls every 2 s and prints a heartbeat every 30 s, so a sweep no longer waits a full 30 s after the last test. Verified with `run-tests-sweep-record` (8 s, passing).
- Private version history artifact republished from `deploy/app/version-history.html` for live 1.51.28e.
- Still open, owner decisions only: the live-version format, which branches may build a release, whether private history stays published after each deploy, and retiring finished plans.
- Not yet pushed at the time of this checkpoint.

## Closed 2026-12-05

- Closed by the owner on 2026-12-05. Index row moved to Closed in docs/handoff.md.

## 2026-12-05 — Astra review fixes pending build

- Cleanup audit review of `1a4d870..d9d5ecc`. Uncommitted checkpoint on `public` / `database` at HEAD `d9d5ecc`. Moved this task back to Open in `docs/handoff.md`. The handoff index test passed all 6 checks.
- B1. Updated the local save guidance in `dev/app/index.html` and `dev/app/info.js`, including Quick start, the manual, and auto-save. One file is the default, dated files are separate backups, and browsers without the picker download a copy. Synced the generated help and left the save defaults as configured. `info.test.js` passed all 8 checks, including the new wording checks.
- B2. Regenerated root `version-history.html` from `CHANGELOG.md` to show live 1.51.28e. `changelog-html.test.js` passed all 14 checks, including the new comparison of the checked-in page and fresh generator output.
- B3. Updated `dev/app/app-update.js` to compare the numeric candidate first, order its letters alphabetically, and put its letter builds ahead of its legacy numbered playtest builds. `app-update.test.js` passed all 9 update-check cases, including both directions of the transition from 1.51.29-playtest.4 to 1.51.29d and the d/e and a/d letter comparisons.
- N1. `make-deploy.sh` rejects a backward letter for the same committed playtest candidate. The existing guard still refuses changed files under the same release number. `make-deploy-channel-3.test.js` now expects d to a to be refused and d to e to build. Syntax checks passed, and five isolated guard cases passed, including backward and forward letters, an equal letter, a new numeric candidate, and a legacy baseline. The channel integration test invokes the builder and was skipped at the owner's direction.
- N2. `release-consistency.test.js` checks the source worker placeholder and requires playtest's deployed page build date and worker release ID to agree with source. The isolated strict playtest fixture passed all 3 checks and rejected each planted error (wrong template stamp, stale playtest version, stale build date). Strict runs against the checkout returned 2 passed and 1 failed per channel at the script-version comparison. Both deployed copies predate the bumped `app-update.js`, `app-options.js`, and `info.js` scripts.
- N3. Updated `dev/app/app-options.js`, `dev/app/info.js`, and the manual in `dev/app/index.html`. Dated files creates a separate file even if the open file has an eligible Drive revision. The existing browser test's same-name expectation is correct for an eligible TEST-named file in a test session. `app-drive.js` permits that matching lineage and keeps its name unless a name is supplied. Added browser coverage for switching to Dated files and Options and help checks in Node. `options.test.js` passed all 9 checks and `info.test.js` passed all 8. `drive-inplace-browser.test.js` passed syntax checking, but running it stopped at local server startup with `listen EPERM` before any browser assertions.
- N4. Updated `README.md` to require a live letter and promote the candidate together with its playtest letter. `docs-in-step.test.js` passed all 13 checks, including promotion instructions and the regenerated README test inventory.
- N5. Indexed the 21 earlier plans in `docs/retired/plans/README.md` and recorded the 1.51.20 build date as 2026-11-22 using `CHANGELOG.md`. Kept 2026-11-20 labelled as the preparation date. The archive index and build-date checks in `docs-in-step.test.js` passed.
- N6. `dev/tools/run-tests.sh` mirrors heartbeats to `PROGRESS` and emits one at each serial test start. Kept the 2-second poll and 30-second heartbeat interval. `run-tests-sweep-record.test.js` passed all 6 checks, including a simulated-clock check for the parallel heartbeat and two serial starts. Runner syntax passed.
- Deployment output and release metadata are pending the orchestrator's build. Next, advance the release stamps for the intended channels, rebuild their output, and rerun strict release consistency, the builder integration case and the fake-Drive browser test in an environment that allows local listening. Full suite, deployment builds, and real club data were skipped. `git diff --check` passed.
Codex usage, 2026-12-05 19:22 EST: weekly reading and reset unavailable.

# N3 release fixes

The worktree (folder `n-backlog-integration`) is on branch `playtest` at `2946cf0` (checked 2026-11-26; the older `13c1cfb` note is an ancestor of that HEAD). Release facts from the repository: `dev/app/index.html` and `deploy/app/index.html` are 1.51.21b, build 2026-11-23. `origin/main` (as this clone's ref stands; not fetched for this note) contains the 1.51.21b live build `b678106`, the 1.51.20 build `9fe16a1`, and the playtest build 1.51.21b-playtest.3 under `deploy/playtest/` (`ff445aa`, from `9a46d8f`). Not confirmed here: what GitHub Pages is serving now, and whether the names check was run for 1.51.21b. `git status` lists uncommitted changes that this note does not describe.

- In-place Drive saves use a file ETag from Drive v2, verify the revision of downloaded content and retry a conditional write against a fresh head. The in-memory Drive test exercises a competing save, calendar review and the first accepted upload.
- Drive and file merges share a per-date calendar review. The leader can export the open file while reviewing. Autosave waits for a decision, and the reviewed calendar enters the merge history.
- Protected corrections preview affected dates, quarters and records. Confirmation records one history entry and undo step. The maker offers an explicit cutoff adjustment with a reason when it can extend the closed season without hiding active rows or records.

The closest Node tests passed. `drive.test.js` passed 15 cases, `drive-calendar-review.test.js` passed 2, `calendar-maker.test.js` passed 22 and `datamerge.test.js` passed 30. The sandbox refused the browser harness's HTTP listener and Chromium startup. Browser verification remains pending for `drive-inplace-browser.test.js`, `drive-autosave-browser.test.js`, `calendar-maker-browser.test.js` and `calendar-correction-browser.test.js`. The Drive transport was simulated. An authenticated provider write remains unverified.

Follow-ups from the brief are maker weekday and range changes, full archived rows after rollover, N72 event-only labels and broader undo/redo coverage. Rollover initially copies the full calendar. Applying the new calendar leaves the selected archive fields in `config.lastYearCalendar`. N71 stays outside this work.

The next check is to run the four browser files in an environment that permits Playwright. Session usage figures were unavailable on 2026-11-24.

## N3 round 2, 2026-11-24

Implemented parts A–D of the round-2 brief in the same worktree at 13c1cfb. In-place Drive writes verify their predecessor, retain a displaced revision for recovery, and bind manual approval to the remote revision and merge plan. Protected calendar edits use the three confirmations and recheck the open file before recording the correction. The calendar maker previews earlier sign-offs, accepts off-weekday dates, and keeps the cutoff adjustment optional.

The closest Node files passed with 50 total cases (drive.test.js 17, drive-calendar-review.test.js 8, calendar-maker.test.js 25). Syntax checks and git diff --check passed. The browser suite was excluded by request. The typed confirmations, Undo, and visibility of the earlier-sign-off and temporary off-weekday notices still need browser verification. Drive used a simulated transport. A live provider save remains unverified.

Maker changes to the existing weekday or range, full archived rollover rows, the N72 event-only label, and broader Undo coverage remain follow-ups. No open owner decisions. The next verification is the four affected browser files when authorized. No commit or push. Session usage figures were unavailable.

## N3 round 4, 2026-11-24

Implemented sections 1–6 of the [round 4 brief](superpowers/plans/2026-11-24-n3-fix-round-4.md) on the uncommitted integration worktree. A recorded closure leaves the classification boundary in place while the first counted night, totals, and attendance award thresholds use the corrected schedule. Reopening checks the pending revision chain and names any displaced revision it retained. Pending storage updates preserve entries for other file IDs.

Pending entries store SHA-256 when available. When a reload cannot verify an unidentified write because SHA-256 is unavailable, the app keeps the pending entry and explains the problem. Ordinary saves and recovery using the live tab's in-memory content still work. Club file content stays out of pending storage.

The focused Node tests recorded 93 passes and 0 failures. Browser, live Drive, and names checks remain pending. The owner still needs to confirm the round 3 approval rule before bundling. Session usage figures were unavailable.

## N3 round 5, 2026-11-24

Implemented sections 1–6 of the [round 5 brief](superpowers/plans/2026-11-24-n3-fix-round-5.md) on `n-backlog-integration` at `13c1cfb`. Blue Jewel grace applies after each qualifying closure and preserves earned dates and drop records. Calendar closures use activity on the row's date for grace, the season start, and automatic quarter locks. Protected State and Type changes again require review, and season-start notices name reclassified sign-offs. Drive keeps pending save checks in memory when browser storage is blocked and warns once.

The focused Node tests recorded 120 passes and 0 failures. The printed jewel cases use invented data in the calendar-maker tests. The standalone season-report test requires migration inputs. Browser, live Drive, and names checks remain pending. The next check is the calendar correction UI, followed by the live Drive checks identified in section 7. No commit or push. Session usage figures were unavailable.

## N3 round 6, 2026-11-24

Implemented sections 1–3 of the [round 6 brief](superpowers/plans/2026-11-24-n3-fix-round-6.md) on the uncommitted integration worktree at `13c1cfb`. Leader drops match by jewel number and retain the original stored date. Recorded closures warn about locked quarters and Event conversions in the existing confirmation. Drive retries pending storage changes, including deletions, and prompts for a reopen when earlier save checks are unreadable.

The closest Node files recorded 93 passes and 0 failures. The new calendar confirmation cases still need browser verification. Live Drive and names checks remain pending. Session usage figures were unavailable. No commit or push.

## N3 round 7, 2026-11-24

Implemented sections 1–4 of the [round 7 brief](superpowers/plans/2026-11-24-n3-fix-round-7.md) on `n-backlog-integration` at `13c1cfb`. Drive preserves the unreadable save-check text before replacing the primary value and warns again after reload until the affected files pass their reopen checks. Tests cover failed storage adds and updates. Recorded closures now use the same weekly lessons notice as other calendar changes. Recorded date moves keep all three confirmation steps, with the excusing warning in the correction review.

The four closest Node files recorded 102 passes and 0 failures. The browser suite, live Drive, and names checks were excluded. The new lesson notice and excused move browser cases remain to be verified when authorized. Session usage figures were unavailable. No commit or push.

## Playtest channel, 2026-11-24

Implemented the [playtest channel brief](superpowers/plans/2026-11-24-playtest-channel.md) on `playtest` at `4edcca2`, with work uncommitted. `make-deploy.sh` generated `deploy/playtest/`. Local imports obtain the parent directory from a folder picker. Drive imports retain the selected file’s parent ID. Saves write the playtest sibling and display its name. Playtest caches and remembered Drive selections use separate keys. Drive access still uses the existing per-file authorization.

Focused Node totals were 62 passed and 1 failed. The release-consistency failure reproduced on the baseline checkout and concerns the tracked live deploy. Clean public rebuilds with and without the playtest changes were byte-identical. The generated playtest channel and Drive lookup passed Node smoke assertions with invented data. No browser suite, real Drive, commit, push, or publication. Session usage figures were unavailable. The remaining verification is browser and provider behavior when authorized.

## Playtest fixes, 2026-11-24

Applied the [playtest fixes brief](superpowers/plans/2026-11-24-playtest-fixes.md) on `playtest` at `4edcca2`. Debug shows a short message when READABLE export is selected in playtest. Season saves still write the playtest sibling. Playtest browser storage uses the `playtest:` prefix for pending writes and recovery, retired settings cleanup, the remembered Drive file, and the reload handoff. Regenerated `deploy/playtest/` locally as `-playtest.2`.

Focused Node checks recorded 94 passes and 0 failures. Clean live deploy output matched the build from `4edcca2` byte for byte. The browser suite and real-provider checks were skipped. The next step is review of the uncommitted changes. Session usage figures were unavailable.

## Playtest merge export, 2026-11-24

Implemented option (a) from the [merge export brief](superpowers/plans/2026-11-24-playtest-merge-export.md) on `playtest` at `4edcca2`, with work uncommitted. The calendar review dialog disables Export local copy in playtest and shows a short message. The browser controls the destination of a plain download, so it could place the export in the playtest folder.

`playtest-channel.test.js` passed 10 cases and `datamerge.test.js` passed 32, with zero failures. The changed module's minified live output matched the previous output byte for byte. The browser suite was skipped and generated playtest files still reflect the previous build. The next step is to regenerate the local playtest build when needed. Session usage figures were unavailable.

## Playtest cancellation checkbox, 2026-11-25

Implemented the [cancellation checkbox brief](superpowers/plans/2026-11-25-cancellation-checkbox-brief.md) on `playtest` at `4edcca2`. The checkbox uses the existing structural calendar edit and one Undo step. An opening cancellation moves the season start to the next counted night even when records exist. Recorded closures still earn attendance grace when there is child or game activity. Attendance and progress reports mark cancelled dates and retain recorded marks and sign-offs. The playtest source suffix is `-playtest.3`.

The two focused Node files recorded 57 passes and 0 failures. All 55 live JS and HTML sources matched their HEAD versions after the live source transform. Five browser cases were added and await an authorized run. The next step is to review those cases in the browser and generate the local playtest build when authorized. Session usage figures were unavailable.

## N74 channel guard, 2026-11-25

Implemented the [N74 builder plan](superpowers/plans/2026-11-25-n74-channel-guard-impl-plan.md) on `playtest` at `9a46d8f`. The builder requires an explicit channel, checks the checkout before writing, and rejects playtest-only filenames in live output. Scratch reuse requires the same task and checkout. Successful detached builds stamp the full commit SHA and append a record after output listing. The temporary browser caller now passes `live`.

`sh -n make-deploy.sh` passed. The filtered runner, `sh dev/tools/run-tests.sh --node-only make-deploy`, passed all 20 builder checks in 6m31s with overlapping retries. `node dev/app/test/deploy-stamp.test.js` passed four checks. Both Node runs used temporary file-backed subprocess capture after the sandbox returned `EPERM` for ordinary capture. The disposable live output matched the pre-N74 build byte for byte. The deployment tree and N73 validator fingerprints matched their starting values. Browser verification and the full suite were skipped.

The builder test exceeded the plan's roughly three-minute threshold in this environment and needs runtime review. After N73 is committed, add the live-only filename rule to `dev/app/test/deploy-contents.test.js` and run `AWANA_STRICT_DEPLOY=1 node dev/app/test/deploy-contents.test.js`. N74 remains open for that check. This checkpoint is uncommitted. Session usage figures were unavailable on 2026-11-25.

## N79 runner classification, 2026-11-26

Implemented the [N79 spec](superpowers/plans/2026-11-26-n79-runner-classification.md) in the `n-backlog-integration` worktree. There is no checkpoint commit for N79. The worker checks the exit code before reading the skip marker, and the regression uses a temporary invented fixture to verify a failure with exit code 1. The owner or planner will run `node dev/app/test/run-one-test-classification.test.js` and review the changes. Tests were skipped by request. No open implementation decisions. Five-hour and weekly usage readings were unavailable.

## N89 playtest demo assets, 2026-11-26

Implemented the ignore rules and both-channel deploy presence checks from the [N89 implementation plan](superpowers/plans/2026-11-26-n89-playtest-demo-impl-plan.md) on `playtest` at `2946cf0`. This checkpoint is uncommitted. Extra TEST files remain allowed under the existing name and fake rules (D-C). The seven approved pre-existing playtest assets are eligible for tracking. Their bytes match the tracked source and live copies as applicable, and their demo manifest and privacy scan counts match the master plan. The scoped status lists exactly seven untracked playtest assets alongside the owner's existing edits.

Syntax and whitespace checks passed. All five synthetic blocked paths remain ignored. With `DEPLOY_CONTENTS_ROOT`, the validator reported `playtest: missing manifest.json` on an exported HEAD and passed both channels after overlaying the seven assets in scratch space. The focused subprocess suites, builder tests, staged-tree check, scratch rebuild and full suite remain pending. The owner can run `node dev/app/test/gitignore.test.js && node dev/app/test/deploy-contents.test.js` from the repository root and expect `3 passed, 0 failed` and `34 passed, 0 failed`.

After the owner runs the names check and accepts the change, copy the main checkout's N89 entry into `BACKLOG.md` and record closure for 1.51.21b-playtest.3. The owner controls staging the seven assets with the rules and tests, and confirms live release timing before landing on `public`. Five-hour and weekly usage readings were unavailable on 2026-11-26.

## N80 candidate build, 2026-11-26

The approved [implementation plan](superpowers/plans/2026-11-26-n80-candidate-build-impl-plan.md) is implemented in the working tree on `playtest` at `2946cf0`. The changes are in `make-deploy.sh`, the two make-deploy test files, `deploy-contents.test.js`, and `service-worker-browser.test.js`. The build validates both channels in its candidate, takes a worktree-local lock, and uses a durable journal for the swap and the detached handoff append. The validator keeps the N89 checks and applies the approved playtest-only exception. A scratch collision check confirmed that a concurrently created empty target survives the refusal.

Shell syntax passed. The builder suite passed 33 cases, the channel suite 13, the validator 47, and the stamp suite 4. The baseline changed the deploy snapshot in all three late-failure cases. Disabling rollback or recovery made the corresponding fault test fail in each disposable copy. Both channels matched baseline output paths, bytes, and stdout, and the playtest build preserved the live app and redirect. The worktree deploy fingerprint matched before and after.

The service-worker fixture built successfully, then browser setup stopped at `Error: listen EPERM: operation not permitted 0.0.0.0`. Browser verification remains pending. Run that test where Playwright can open its local listener, then add the one-line `AGENTS.md` and `README.md` updates as the plan specifies. The consolidated log is `/tmp/awana-n80.log`.

The five-hour and weekly Codex usage readings and reset times were unavailable at the 2026-11-26 16:30 EST checkpoint. No local checkpoint commit.

## N86 save receipt, 2026-11-26

Stage 3 is implemented in the working tree on `playtest` at `2946cf0`, with no checkpoint commit. The [implementation plan](superpowers/plans/2026-11-26-n86-save-receipt-impl-plan.md) and [master plan](superpowers/plans/2026-11-26-n86-save-receipt-master-plan.md) describe the open backlog item. `dev/app/save-receipt.js` counts changes in the JSON passed to the save. `app.js`, `app-season.js` and `app-drive.js` report destinations and keep the check in memory. Download again sends the current snapshot as a dated copy and preserves pending edits. The Drive File menu copy also preserves pending edits.

Focused Node results were 7/0 for save-receipt, 5/0 for save-outcome, 11/0 for playtest-channel, 5/0 for drive-errors, 6/1 for backlog-open-items, 5/0 for versions, and 47/0 for deploy-contents. The backlog failure is the expected N86 check passing while the item remains in `OPEN`. Browser test syntax passed for save-receipt, drive-autosave and drive-inplace. Browser execution, shared-flow browser regressions and manual checks remain unverified. The next step is Stage 4 review and browser verification in a normal terminal, followed by backlog closure after acceptance.

The five-hour and weekly Codex usage readings and reset times were unavailable at the 2026-11-26 17:26 EST checkpoint.

## N85 Tonight and My class, 2026-11-26

Implemented the [N85 implementation plan](superpowers/plans/2026-11-26-n85-tonight-class-impl-plan.md) on `playtest` at `48eed0f`. The changes are uncommitted. The Tonight strip opens the kept class on Attendance for a meeting night and on Sign-offs for Cancelled or No club nights. Attendance and Person share page-memory class and night context, and Reports previews the standard Class binder with an ordered list of included sheets. The list includes emergency, medical and photos. An accepted file change, merge or new data file clears the context.

The focused `club-night-rule` filter passed six cases with zero failures. JavaScript syntax and scoped whitespace checks passed. The new `tonight-class-browser.test.js` and the plan's browser regressions await a normal terminal with Playwright. Mike's decisions are reflected in the implementation. The next step is browser verification and Stage 4 review. The five-hour and weekly usage readings and reset times were unavailable at this checkpoint.

# N80 candidate build implementation plan

Line ranges refer to `playtest` at `2946cf0` for the builder and deployment tests, and to the current working copy for the N89 validator. Use temporary copies with invented `TEST` fixtures for every build and fault injection.

## Files Sol will touch

- `make-deploy.sh` and `dev/app/test/make-deploy{,-channel}.test.js` for candidate assembly, transaction handling and build coverage.
- `dev/app/test/service-worker-browser.test.js:9` for the approved one-line fixture copy.
- `dev/app/test/deploy-contents.test.js` for the playtest-only rule and its focused coverage, after Opus approves the rule change below. Preserve the pending N89 edits.
- `AGENTS.md` and `README.md` for the master plan's one-line additions after the tests pass.

This plan supersedes the master plan where it describes the browser fixture, the validator edit, lock takeover or recovery.

## Builder changes in `make-deploy.sh`

| Current lines | Implementation |
| --- | --- |
| 1–107 | Keep the N74 argument, branch, detached and scratch guards ahead of transaction setup. |
| 108–115 | Keep the dependency check and replace the line 114 trap with cleanup and recovery. Resolve the normal and detached candidate parent with `git rev-parse --git-path awana-deploy` (D1). Use `.awana-deploy` in plain copies and a hidden sibling of the target for scratch. Acquire the lock and recover leftovers before building, following the protocol below. Initialize cleanup state before acquiring resources and route HUP, INT and TERM to the EXIT handler. |
| 116–188 | Keep the source transforms, N74 live guard (150–153), build allowlist and fixture checks. Keep the stale-version and release comparisons (156–167, 179–188) pointed at the previous output. |
| 189–248 | Mirror `deploy/` into a fresh candidate when it exists, excluding the chosen channel's `app/` and redirect via anchored rsync excludes. For scratch, use a single-channel candidate and write or copy the task marker at 189–193. Copy the built app into the fresh candidate at 194–195. A playtest build may start with `deploy/app` absent, including when `deploy/` is absent. Assemble and install only `deploy/playtest` and any needed parent directory. Leave the live app and live redirect as found, with no live stub. Retarget stamping and build metadata (196–222), Drive config and redirect (223–225), demo and manifest (226–237), and service-worker generation (238–248) to the candidate. Keep the inputs and sorted shell file list used to generate the output. |
| 249–258 | Run the existing final scan on the candidate channel, including its root, with the existing prune and scratch-marker rules. Then run `DEPLOY_CONTENTS_ROOT="$cand" node dev/app/test/deploy-contents.test.js`, capturing stdout and stderr in the build temp directory. Fail closed if the validator is missing or exits nonzero. Report the failing channel and that the output was untouched. Apply the validator to both channels in the mirror (D4), with the playtest-only exception below after Opus approves it. Leave `release-consistency.test.js` in CI (D3) and defer upload-job revalidation to N78 (D5). |
| Between 258 and 260 | Add S0–S3. Check devices, back up the redirect, and persist the recovery journal before any output mutation. Move the old app aside (S1), move the candidate app into place (S2), and replace the redirect (S3). Track directories created for first builds so a failed attempt restores the original absence. Reused scratch keeps its existing marker. A new scratch target gets the complete candidate in one rename, with transaction metadata kept out of the installed folder. |
| 260–296 | Keep the listing format and success message order. In detached mode, save the original handoff file's existence and byte length before calling the existing record writer (270–284), after S3 and before commit (S4). On a record error, restore only the attempted append and reverse the deploy swap (D2). An existing directory at the handoff path must be left intact. Persist the commit at S5 before printing the listing or any success message. |

## Validator rule change requiring Opus approval before Sol implements N80

The owner approved a playtest-only build when `deploy/app` is absent. The validator exception changes the master plan's rule that live is required. Send this exact change to Opus for review before handing implementation to Sol.

- At `dev/app/test/deploy-contents.test.js:66–93`, add one explicit opt-in for a playtest candidate, for example `DEPLOY_CONTENTS_CHANNEL=playtest` together with `DEPLOY_CONTENTS_ROOT`. Set the channel only on the normal or detached playtest validator invocation. Clear any inherited channel hint for live and scratch invocations. Scratch continues to validate its single app at the override root.
- Skip only the live test when the opt-in is active, DEPLOY_CONTENTS_ROOT is set, the override root contains no entry other than playtest, and playtest/app is a directory. Use an absence check that distinguishes a missing entry from a dangling symlink, a non-directory entry or an unexpected filesystem error. Reuse the existing local `skip` result. The skip reports through the file's local skip result only and never prints SKIP: needs real files. Keep the current missing-live failure in all other cases and run the full live check whenever the live app is present. Accept DEPLOY_CONTENTS_CHANNEL only when it equals playtest and DEPLOY_CONTENTS_ROOT is set. Any other value, or the variable without the root, fails the live test.
- Keep `problems()`, `missing()`, the existing playtest check, default committed-tree and CI behavior, and exit handling as written. The playtest app must pass its full check to approve the candidate. Extend the override subprocess fixtures at lines 134–186 to cover a clean playtest-only candidate, a broken playtest under the opt-in, an absent or incomplete playtest, missing live without opt-in, invalid live with the opt-in, a stray entry at the override root such as App/ or index.html under the opt-in, the opt-in without DEPLOY_CONTENTS_ROOT, and an invalid opt-in value. Include a non-directory live entry or dangling link to verify it can't use the exemption.

## Lock and stale takeover

- Use one lock per checkout for both deployed channels. Linked worktrees resolve separate lock locations through D1. Keep the target-specific scratch lock beside the canonical target.
- Create the lock directory exclusively and publish a complete owner file containing a PID and its process start time. Use a stable OS process identity such as Linux process start ticks paired with the boot ID. A matching process identity holds the lock. A confirmed missing process, a different start time for that PID, or a different boot ID means the lock is stale. Fail closed when the owner file is missing, malformed or unreadable, or the identity check is inconclusive. Report the lock location for manual inspection.
- Serialize lock creation, owner inspection, takeover and release with a short advisory lock on a stable file beside the lock directory. Keep that file at the same inode across invocations. Under this guard, rename a confirmed stale lock aside to a unique sibling and acquire the canonical lock before proceeding. A competing process must inspect the current owner under the guard before doing anything to the canonical lock. Clean up only the renamed stale lock and release the canonical lock only when its owner matches the current run. Run candidate recovery while holding the canonical lock.

## Durable swap and recovery

- At S0, prepare the candidate and redirect backup, and record the expected channel, mode, target identity, original path presence, new scratch status, and the detached handoff's original state if applicable. Distinguish a missing handoff, a regular file with its original byte length, and a directory that the record writer must leave intact. Include any parent directories the transaction may create. Use a versioned journal kept with the candidate outside the output. Write it via a temporary file and atomic rename. Sync candidate data, backups, journal and relevant parent directories before creating output paths or renaming output.
- Sync affected directories after each swap rename and sync the detached append and any newly created handoff directory entry before S5. Use a durable commit marker published atomically after all those writes are durable. Sync its directory before reporting success. Leave the active journal available until committed cleanup. Treat sync failures before the commit marker is published as transaction failures. If the commit marker was published and its sync reports failure, keep the journal and backups, report the uncertain commit and exit without a success listing. Let the next locked run resolve the state from disk.
- Use the same disk-based rollback for trap cleanup and the next invocation. Derive each inverse from the journal and the actual candidate, backup and target entries. Allow for a rename that completed just before a signal and for a previous rollback interrupted between operations. Preserve enough evidence until rollback is synced to distinguish an already restored path from a newly installed path. Restore the previous app and redirect, remove newly installed entries with no prior counterpart, and remove only transaction-created directories that are empty. For new scratch, reverse the whole-target rename. Undo only the attempted detached append using the recorded existence and byte length. Attempt deploy rollback even if handoff restoration fails. Check every inverse explicitly because `set -e` is suppressed in conditional calls.
- On startup, accept only the known journal format, recognized phases and expected paths under the current checkout or approved scratch target. Derive move paths from the checked target and fixed candidate-relative names. Refuse malformed journals, unexpected targets or file states, and ambiguous active transactions. Leave the output and recovery material in place for inspection. A candidate with no journal can be removed as a pre-swap leftover if it has no evidence of a started swap.
- Sync restored entries and parent directories before marking rollback complete or deleting recovery material. If rollback fails, keep the journal and remaining backups and report the failed stage, backup location and restore commands appropriate to the paths still present. A valid committed transaction keeps the new output and only needs cleanup. Once commit or rollback is durable, atomically rename the transaction directory to a cleanup-only name and sync its parent before deleting it. This keeps an interrupted cleanup from being mistaken for an active swap.

## Test changes and failure cases

- `dev/app/test/make-deploy.test.js` 18–39 and `dev/app/test/make-deploy-channel.test.js` 17–38. Copy the existing content validator back after stripping `dev/app/test` (24 and 23). Replace the redirect-only playtest seeds (32–33 and 31–32) with a successful plain-copy playtest build after live for the two-channel fixtures. Copy only approved invented inputs. Keep the regular and nested build assertions at channel-test lines 278–318.
- `dev/app/test/make-deploy.test.js` 41–75 and 135–137. Reuse the environment and snapshot helpers. Put fault shims in a separate temp directory with a per-run counter and resolve the original command before modifying `PATH`. Assert that each intended injection was reached. Register temporary paths for cleanup.
- `dev/app/test/make-deploy.test.js` 87–112. Add whole-deploy snapshot comparisons to the four existing release refusals (F3). Keep the build, allowlist and fixture refusals at 115–133 (F2). Add the cases below after line 133, before cleanup.
- `dev/app/test/make-deploy-channel.test.js` 134–229, 255–263 and 320–331. Keep the N74 guard and source-check cases (F0 and F2). Keep the detached success and record-format checks at 231–253.
- `dev/app/test/make-deploy-channel.test.js` 265–276. Update the existing N74 failure case (F11). Keep the directory at the handoff path as the fault. Invert the listing assertion at 272, keep the no-success and empty-directory assertions, and compare full deploy snapshots at 267 and 275. Add a partial-append fault within the same block or adjacent coverage using a temp handoff file and an inherited file-size limit with SIGXFSZ ignored so the write reports failure to the builder. Verify that the limit allows part of the append before blocking the rest. Assert byte-for-byte handoff restoration and no listing. Add F16 before cleanup at 333.

For ordinary failures, assert nonzero exit, the stage diagnostic, equality of the pre-run and post-run snapshots, and cleanup of the candidate and lock when acquired by that run. Take the snapshot after applying any fault planted in the output.

| Case | Injection and checks |
| --- | --- |
| F1 | Seed a lock with the test process's PID and start time. Assert refusal and preservation. Test stale takeover for a dead PID and a reused PID with a different start time. Assert refusal when the owner file is missing or malformed. Race two contenders for a stale lock and verify only one can acquire it while held. |
| F4 | Bump the app version and replace the temp copy of `stamp-source.sh` with a script that exits 3. Assert the late assembly failure and unchanged output. |
| F5 | Bump the version and plant `deploy/TEST-stray.txt` at the deploy root. Assert the existing non-code STOP, untouched-output message and preservation of the planted file. |
| F6 | Bump the version and plant an invented `client_secret` placeholder in the temp deployment config. Assert the content STOP and a `live:` validator diagnostic. |
| F7 | Plant non-fake `x-TEST.json` in the existing playtest demo, then build live. Assert a `playtest:` diagnostic and equality for both channels. Cover the reverse direction with a live plant if the fixture permits. |
| F8 | Remove the validator from the temp copy. Assert the missing-validator STOP. |
| F9 | Shim the two device queries to return different IDs and assert refusal before output changes. If the query cannot be isolated, record the optional case as skipped without the runner's real-files skip marker. |
| F10a | Fail the forward `mv` at S1, S2 and S3 in separate copies. Let inverses run. Assert stage-specific STOP, exact restoration and no leftover. Give the previous redirect a distinct valid HTML body so restoration is observable. |
| F10b | Fail S2 and the attempted inverse. Assert the failed-rollback STOP and a usable restore command, a journal and the exact old app bytes in the backup while the target app is absent. On a fresh invocation, let recovery run and force an early build refusal after recovery. Assert the recovery NOTE and the exact original snapshot, then run successfully and compare with an uninterrupted build. |
| F12 | Have a `node` shim send TERM to the builder when the content validator starts. Assert cleanup before any swap. |
| F13 | Send TERM from the S2 `mv` shim before the rename. Also test a signal just after a forward rename succeeds. Assert that cleanup restores the original output in both cases. |
| F14 | Send KILL just before S2. Assert the journal and old app survive, then use the F10b recovery check to prove restoration before any new build. |
| F15 | Seed an orphan candidate with no journal. Assert the cleanup NOTE and compare the subsequent build against a clean control. |
| Recovery refusal | Seed a malformed journal and one that names an unexpected target. Assert refusal with the output, journal and backups preserved. |
| Recovery durability | Inject a sync failure before swap, after a swap rename and while syncing the published commit marker. Assert no success listing and verify that recovery follows the durable state found on disk. Interrupt rollback and restart it. Interrupt committed cleanup and verify the next run preserves the approved output. |
| F16 | Reuse an approved scratch folder, inject F6, and assert the scratch snapshot (including the marker) and both deployed channels are unchanged. Assert the sibling candidate is gone. |

Add success checks for D1 in a temporary linked worktree, for a first playtest build with live already present, and for a playtest-only build from an empty deployment. In the last case verify the full playtest output and confirm both `deploy/app` and the live root redirect are absent. Add a failed first playtest swap that restores the original absence, including any newly created parent directories. Check the worktree-local Git path, clean Git status and lack of temporary files under the output. Use the existing new/reused scratch cases at channel-test lines 168–201 to check markers and cache prefixes.

## Closest tests and acceptance

Run from the repository root during implementation.

```sh
sh -n make-deploy.sh
node dev/app/test/make-deploy.test.js
node dev/app/test/make-deploy-channel.test.js
node dev/app/test/deploy-contents.test.js
node dev/app/test/deploy-stamp.test.js
node dev/app/test/service-worker-browser.test.js
```

Run the late-failure tests F4–F6 against the baseline and verify that the old builder actually changes the snapshot, even when a missing STOP would also make the test fail. After implementation, confirm that the swap and recovery tests detect disabled rollback or recovery using disposable copies. Run the service-worker browser test with Playwright against the candidate-built output in its temporary project copy. At `dev/app/test/service-worker-browser.test.js:9`, recreate the stripped test directory and copy only `deploy-contents.test.js` into it on the same setup line. The build on line 10 then runs the validator against the candidate before the test serves the installed output. The stamp test calls the stamp helper directly and needs no edit.

Use two identical, validator-clean temporary seeds. Run the baseline script from `2946cf0` and the new script for each channel. Compare recursive file lists, bytes and stdout after each build, including the service worker's shell list and release ID. Verify that a playtest build preserves live output. Compare the source worktree's deploy fingerprint and status before and after the proof. Account for the intended source edits in the status comparison. After tests pass, make the master plan's one-line documentation additions at `AGENTS.md:19` and `README.md:394`, preserving existing edits. Full-suite and commit checks follow the repository's approval cadence.

## Bring back to the design lead

- Opus must approve the playtest-only validator rule above before Sol implements N80.
- Confirm the scratch collision rule if an external process creates an empty target between the final check and the new-scratch rename. The builder's lock coordinates other builder runs.
- Bring back any change to successful output or stdout, an alternate candidate location, `mv --exchange`, a builder test hook or a copied validation rule. Preserve the pending deployment and validator work. The owner retains the backlog entry decision (Q1).

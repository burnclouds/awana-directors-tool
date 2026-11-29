# Suite correction implementation plan

Planning log for 2026-11-27. Line references are relative to the current worktree. Test filenames below are under `dev/app/test/`.

## 1. Documentation drift

| Failing file | Planned edit | Type |
| --- | --- | --- |
| `info.test.js:20–22` | Run `node dev/tools/sync-guide.js` to regenerate the N86 manual text in `dev/app/index.html:669`. Review the generated diff and keep the exact-text check. | Doc |
| `docs-in-step.test.js:15–24` | List `cover-packet.test.js`, `cover-packet-browser.test.js`, `save-receipt.test.js`, `save-receipt-browser.test.js`, `save-outcome.test.js`, `tonight-class-browser.test.js`, and `run-one-test-classification.test.js` in `README.md:198–389`. Insert `save-receipt.js` after `store.js` in the script order at line 401. Also list the new deploy test beside line 235. | Doc |
| `release-consistency.test.js:13–20` | Set `CHANGELOG.md:7` to `## 1.51.22b (unreleased)`, matching `dev/app/index.html:6`. The heading already says unreleased, so this preserves the existing deploy-check conditions. | Doc |

## 2. Browser harness corrections

| Failing file and edit lines | Planned edit | Type |
| --- | --- | --- |
| `tonight-class-browser.test.js:2–3, 45–46` | Require `./lib/app-dialogs` so the runner's preload leaves the app dialogs to the test. Keep native beforeunload handling and all 16 cases. **Coverage flag:** the helper opt-out also bypasses the shim's native alert/confirm/prompt tripwire. Record and fail on those events locally to preserve coverage. | Test |
| `drive-autosave-browser.test.js:45–49, 113–170` | Add a default-off `session()` option, passed through `prep()`, to leave the app's `Google Drive save` dialog for the N86 Close and Try again cases. Match the exact app title before the default dismiss; keep native and unrelated dialog handling. Preserve the Download now, retry, receipt and dirty-state assertions. | Test |
| `drive-inplace-browser.test.js:44–48, 129–160` | Use the same scoped session option for the N86 403/folder-picker cancellation case. Preserve the explicit Close and copy checks. Keep compatibility enabled in both Drive files. | Test |
| `cover-packet-browser.test.js:47–54, 118–120, 380–381` | Accept native beforeunload separately from app dialogs. Find the phone pickers by `#coverNight` and `#coverScope`, as elsewhere in this file. Preserve visibility and verify their associated labels separately. **Loosening:** permit whitespace/wrapping between the three PDF heading words, for example `/\bWorkers\s+Not\s+Available\b/`. Preserve page counts and per-page checks. | Test |
| `reports-cleanup-browser.test.js:106` | Insert `btnCoverPacket` immediately after `rSel` in the exact ordered list. **Rejected loosening:** filtering visible controls would stop detecting unexpected hidden controls. | Test |
| `save-receipt-browser.test.js:212–225` | Compute the two-row limit from one computed text line, the computed action-row minimum, one computed row gap, vertical padding and borders. Keep the single text line, viewport and 44px button assertions. Confirm actions occupy one row. **Potential loosening:** record the old and computed limits at 390px. If the computed limit is higher, report the delta as a looser pixel ceiling before applying it. | Test |

The dialog root cause is in the interaction between `dev/tools/run-one-test.sh:16` and `lib/pw-dialog-compat.js:12–23`. The Drive option can match the synthetic dialog's `title()` against `dev/app/app.js:91` before the existing fallback. The runner preload itself needs no edit.

## 3. Failures reported at HEAD and before N73

| Failing file and edit lines | Planned edit | Type |
| --- | --- | --- |
| `binders-dialog-browser.test.js:22, 39` | Require exactly nine page boxes and add `clubCalendar` before `noteSheets` in the exact Coaches list. | Test |
| `debug-nodate-browser.test.js:18–23` | Open with `App.showTab('debug')` and find `WR alone` in the heading's following list. Keep the reset and preservation checks. | Test |
| `info-browser.test.js:20–25, 113–117` | Allow a fixture-free session, dismiss the splash, and import the downloaded calendar with no data file open. Keep the strict four-row assertion. **Coverage flag:** this changes the setup from replacing an open file's calendar to initial import. Update the case description to match; it currently also mentions a rotation file it never imports. | Test |
| `drive-browser.test.js:39–55, 124–130` | Mock v2 metadata with a quoted strong ETag and matching `headRevisionId`. Handle the v2 conditional PUT, capture `If-Match`, and return v2 `title` plus the updated revision. Preserve the one-write, opened-file and no-create checks. | Test |
| `signoff-review-browser.test.js:40–52` | Enter and verify a staged tab before creating the held edit, then open Progress Review without applying or discarding it. Preserve the pending assertion, the Unapplied edits message, the warning and the post-close state comparison. | Test |

## 4. Timeout corrections

- **Test.** Split `make-deploy.test.js:142–470` into a new `make-deploy-transaction.test.js` starting with the intact parameterized block at lines 192–212. Move its transaction helpers at lines 142–190 with it. Keep the early cases at lines 80–140 in the original file, share common setup as needed, and keep independent cleanup and result reporting in both files. Compare combined case inventory and assertion counts with the original.
- **Test harness.** Run `make-deploy-channel.test.js` alone. In `dev/tools/run-tests.sh:45–63`, keep it out of the parallel pool and run it after the pool finishes when selected, using the same per-file wrapper and result reporting. Verify standalone selection and normal discovery. Keep the existing 600-second timeout.

## Verification log

Mapped all 16 reported failures against current source. The plan calls for documentation and test changes only. No test run or build was performed during planning. During implementation, run each affected file individually through the normal runner with the compatibility shim active, and run each deploy file separately. Record passes, skips and timings. Run the full suite only after owner confirmation before a commit. Report any additional assertion loosening explicitly before applying it.

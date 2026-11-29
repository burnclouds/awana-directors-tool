# N86 implementation plan

Stage 2 · 2026-11-26 · `playtest` at `2946cf0`. Line ranges refer to the current worktree before implementation. See the [master plan](2026-11-26-n86-save-receipt-master-plan.md) for the full acceptance criteria.

A failed **Check saved copy** reports the problem and offers **Download again**. Every check leaves the unsaved state alone. A download receipt stays until closed or checked. A confirmed write folds into the file info tip after 60 seconds. Automatic saves produce no receipt. N86 fixes all three findings below.

## Build order and edit sites

1. **Count recorded changes.** Add `dev/app/save-receipt.js` with a version marker and the browser/CommonJS export pattern in `dev/app/store.js:1–14,96–98`. Fingerprint the exact JSON passed to the save path. Strip a BOM, parse the raw JSON, validate its format and club-year label, and sum each History entry’s `changes.length`. An empty or absent History counts as zero for legacy files. Reject malformed history arrays or entries with a generic message. Keep only the year and count or a fixed error code. Compare year first, then count. Wording should report the observed count and year, with a distinct zero-count result. For fewer or more changes, report the count difference without inferring when the copy was saved. Equal counts alone cannot establish file identity. See the read-only references in `dev/app/season.js:16,87,117–157,484,1588–1597` and the Undo/Redo recording in `dev/app/app-season.js:150–160`.

2. **Report the result where it is known.** In `dev/app/app.js:68–96,116–155`, pass an optional outcome object through `App.download`. A closed writable confirms a file-handle save. A picker `AbortError` means cancellation. A failure in creating, writing, or closing a writable, including an error named `AbortError` at that stage, clears the failed handle and records that a download started if the fallback click succeeds. Preserve the existing success and cancellation return contracts. Record Drive’s local fallback once, after the Try again or Close dialog resolves. A successful retry replaces the fallback outcome. Preserve calendar review and file-switch handling. For an uncertain Drive result, say Drive could not confirm the save. Record playtest confirmation only after the adapter succeeds, with destination and cancel/refusal flags only.

   In `dev/app/app-drive.js:183–191,239–282,287–309,327–344`, attach confirmation after a Drive write resolves. Include whether a merge was applied and fingerprint the accepted body, using `up.savedBody` when present, then the final merged body or original text. Hold the fingerprint in the metadata, without storing the body or exposing Drive identifiers. Preserve the queue, retry, merge, and pinning behavior.

3. **Publish the receipt and fix Drive’s one-off download.** In `dev/app/app-season.js:168–195,213–253,336–374`, create outcome metadata only for manual attempts and build the receipt from the save snapshot and the count already computed for the unsaved badge. Skip `markSaved(s0)` for the existing `oneOff` route and keep its successful-download return contract. This covers both menu callers in `dev/app/app-drive.js:395–415`. Preserve existing accounting for ordinary local downloads, confirmed saves, cancellation, and Drive refusal. Keep late edits pending using the captured sequence. In `dev/app/app-season.js:18–37,310–334,589–604`, clear and invalidate receipt work on open, new season, or applied Merge. Use an attempt identity so an older completion cannot replace a newer receipt, and distinguish an in-place Drive save’s own refresh from opening a different file. The refresh can replace the season object. It must still allow that Drive save to show a receipt.

4. **Add the strip and picker.** Insert them under the header inside `#stickyTop` in `dev/app/index.html:20–32`. Load the new module before `app.js` at `dev/app/index.html:826–833`. Wire the controller at `dev/app/app.js:501–520`, near the file info tip, and style the strip at `dev/app/style.css:294–299,573–587`. Use a dedicated read-only input and a status region. Clear the input before reading. Enforce the master plan’s 25 MB limit before `File.text()`, discard the file and text after parsing or failure, and render fixed messages with validated year and numeric count only. Cancel leaves the receipt intact and returns focus to Check saved copy. Ignore stale reads after close, replacement or file change. A completed check transitions the download receipt to its result, with **Download again** on every failure. Keep the receipt’s safe first line for the file info tip after closing or folding. Document the comparison and its limits in `dev/app/info.js:11–16`.

5. **Finish source integration.** Update changed script version markers (line 1) and release metadata at `dev/app/index.html:6–7` per the branch’s release convention. The builder already stages top-level scripts and generates the shell list (`make-deploy.sh:505–522,607–624,645–655`). Add the N86 changelog line at the top release entries (`CHANGELOG.md:1–17)) and manual checks at `docs/reference/playtest-checklist.md:11–37,63–75`. Follow the master plan’s `OPEN` tracking at `dev/app/test/backlog-open-items.test.js:1–22` in the implementation checkpoint. Its passing N86 check intentionally turns red while the ID remains in `OPEN`. Stage 4 owns closure. Use invented TEST data only. Saved JSON bytes and playtest sibling-only writes are acceptance gates. Release output stays outside this work.

## Tests and closest commands

| Test file | Acceptance |
| --- | --- |
| New `dev/app/test/save-receipt.test.js` | **Change-count regression:** record two edits that fold into one History entry and prove the second save has one more change while the entry count stays the same. Cover Undo/Redo, raw legacy History that opening would upgrade, blank or missing History, malformed history, BOM, rejected formats and each comparison result. |
| New `dev/app/test/save-outcome.test.js`, using the VM harness pattern in `dev/app/test/playtest-channel.test.js:86–119` | **Failed-write regression:** separate picker cancellation, confirmed close, write rejection and close rejection. Assert one download of the original bytes and a fallback outcome on rejection, with confirmation recorded only on a successful close. |
| New `dev/app/test/save-receipt-browser.test.js`, using `dev/app/test/save-dot-browser.test.js:1–24,88–111,127–129` | Save via the real UI and compare captured bytes with the save snapshot. Test successful, older, newer, other-year, blank, Readable, unreadable and oversized picks. Failed picks offer Download again. A cancelled pick returns focus to Check saved copy and leaves the receipt and dirty state intact. Cover Save as cancellation and fallback receipt copy using a picker stub and a generated season in an isolated browser context. Assert post-save edits update the badge and strip while the expected count stays fixed. Check ×, Esc, keyboard access, two lines at 390 px with 44 px touch targets and no sideways scroll, the 60-second timer, and invalidation of pending saves or checks on file switch. Instrument storage, network, logs, URL creation, opened-file list and season JSON for match and failure. Verify no picked name or roster data is displayed and no picked file or text is retained. |
| `dev/app/test/drive-autosave-browser.test.js:40–93,237–244` and `dev/app/test/drive-inplace-browser.test.js:85–126,249–274,291–301` | **Drive Download now regression:** click the File menu action while Drive is active. Assert one timestamped download, no Drive upload, the same pending summary and dirty state, and a copy receipt with a check. Checking the download keeps the edits pending. A normal Drive save then uploads the pending edit and clears it. Also cover 403 plus cancelled folder picker, one fallback download, existing retry dialog, successful retry, dated and in-place confirmation including a merged refresh, and no receipt for automatic success or refusal. |
| `dev/app/test/playtest-channel.test.js:125–216` | Assert local and Drive confirmations, cancelled folder picker and refused Drive write. Only the `-playtest.json` sibling can change. Assert the original bytes and write targets. |

Run from the repository root, one closest test at a time.

```sh
node dev/app/test/save-receipt.test.js
node dev/app/test/save-outcome.test.js
node dev/app/test/playtest-channel.test.js
node dev/app/test/drive-errors.test.js
node dev/app/test/save-receipt-browser.test.js
node dev/app/test/drive-autosave-browser.test.js
node dev/app/test/drive-inplace-browser.test.js
node dev/app/test/backlog-open-items.test.js
node dev/app/test/versions.test.js
node dev/app/test/deploy-contents.test.js
```

With Playwright available, rerun the shared-flow regressions individually.

```sh
node dev/app/test/save-dot-browser.test.js
node dev/app/test/save-style-browser.test.js
node dev/app/test/update-autosave-browser.test.js
```

Point `NODE_PATH` at the environment’s Playwright installation if needed. Record browser skips explicitly. Hand-check Chrome Save as and cancellation, Firefox download, phone layout and picker, and the playtest original with TEST data. Run the full suite only before an authorized commit and after owner confirmation.

## Decision to return to the owner

Confirm what **Download again** sends if edits were made after the receipt. Recommend a fresh timestamped local copy of the current snapshot through the existing download route, leaving pending edits unchanged. An exact repeat would require keeping the original save bytes in memory beyond the save, which is outside the master plan’s receipt-data limit. Fingerprinting and outcome work can proceed before this decision.

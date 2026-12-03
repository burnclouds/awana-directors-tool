# N106–N109 correction plan

Working tree on `playtest`, HEAD `2255721`. The task handoff records `save-dot-browser` at 18/18, `undo-autosave-browser` at 3/3, `save-receipt-browser` at 14/15, and `update-autosave-browser` at 9/12, with the same three update failures on clean HEAD. This review attempted all five named files individually. Chromium startup and local HTTP listening were blocked by the sandbox before any assertion ran.

For each test below, run this command from `dev/app`, substituting one named file at a time.

```sh
NODE_PATH=/home/burnclouds/awana-test-tools/node_modules NODE_OPTIONS="--require $PWD/test/lib/pw-dialog-compat.js" node test/<name>.test.js
```

1. **Fit the clean phone header after a save. Routine fix for Sol.** See `dev/app/test/save-receipt-browser.test.js:216–242`, `dev/app/index.html:22–39`, and `dev/app/style.css:349–353,382–389,450–455,603–610,735–745`.

   The test downloads first. That hides the clean pill and reveals the receipt checkmark. The first assertion measures the whole document. The receipt panel is a separate fixed element. The header still forces four nonshrinking items onto one line, and the new caret adds at least 26 px. The old phone rule orders `#btnUndo` inside its new wrapper, putting the caret first and Undo at the far right.

   At 390 px the header has 370 px between its 10 px side paddings. Using the local 15 px system font metrics, the Save split, More, checkmark, and Undo group occupy approximately 195 + 46 + 31 + 109 px, plus three 6 px gaps. That puts the right edge of `.undogroup` / `#btnUndo` near x = 408, about **18 px beyond the viewport**. This is a CSS and font calculation. Capture the actual document width and rightmost control rect in the existing width assertion before editing. The receipt has 340 px of text space and its ordinary download message measures about 329 px.

   Give the phone action row wrapping in both saved and dirty states. Move the Undo order to the wrapper and restore the two inner buttons to DOM order. Keep Download and the dirty pill first, with the two Undo controls together. Retain the receipt's one-line status, single row of actions, and 44 × 44 px button checks. Run `save-receipt-browser`, then `save-dot-browser`.

2. **Check each printed attendance column by its purpose. Routine fix for Sol.** See `dev/app/test/attendance-volunteers-n106-browser.test.js:8–40`, `dev/app/reports.js:45–49,62–96`, `dev/app/style.css:114–125`, and `dev/app/test/lib/app-page.js:24–32`.

   Rendering the TEST fixture directly confirmed two Puggles volunteer rows with seven Attendance boxes each and zero grey cells. Both tests currently assume every volunteer has at least one grey cell. The first also looks only on the room's first page.

   Search all pages of the assigned room. For each volunteer, require a clear Attendance box per date, grey write-in or other mark boxes, and a grey Color Team cell wherever that column exists. For a single date heading without subcolumns, check the Attendance box directly. Require both a Puggles volunteer and a volunteer on a multi-mark sheet so both branches execute. Keep the zero-grey check for every child. Report room, row and column indexes on failure.

   Use the helper's print-media check on representative cells to verify the computed grey fill and exact print-color adjustment, and that an Attendance box stays clear. Existing PDF coverage checks landscape dimensions. Include a case where an adult falls on page two after the twentieth row. Finish with the helper's `t.done()` so assertions yield an exit status and the browser and server close. Run `attendance-volunteers-n106-browser`.

3. **Exercise the Undo dropdown through the controls. Routine fix for Sol.** See `dev/app/test/undo-autosave-browser.test.js:13–69` and `dev/app/app-season.js:146–188`.

   The passing dropdown case already makes twelve edits, checks the ten-item cap, selects step three, compares the resulting data, and checks dismissal. Extend it to verify newest-first labels, Redo through all three steps in order, and dismissal with Escape without changing data. At 390 px check that all choices fit onscreen. The present anchor clamps only its left edge and the menu is at least 240 px wide. If it crosses the right edge, measure the visible menu and clamp it using the file menu's pattern in `dev/app/app.js:538–541`. Run `undo-autosave-browser`.

4. **Verify what each attendance edit says. Routine fix for Sol.** See `dev/app/test/save-dot-browser.test.js:50–93,94–115`, `dev/app/app-season.js:157–165,208–240`, and `dev/app/season.js:1649–1659,1667–1675,1755–1764`.

   The passing assertions check label prefixes, chronological order, draft placement, and removal after Undo. They would pass with every detail line empty. Use distinct TEST child and adult edits on the same date. Assert the visible person, date, mark and direction in each row, in order made. Include the first mark on an empty date and Undo of an already saved mark.

   The first mark creates a whole-night patch whose description is “Night entered, 1 child marked”, even for an adult. A standalone Undo carries the original patch with negative direction, while `detailOf` reads it forward. In the summary formatter, expand whole-night attendance changes into person/mark descriptions and use the edit direction when describing old and new values. Keep the date from the history label, the existing three-detail limit and remainder count, and the original patch identity used to cancel paired edits. Run `save-dot-browser`.

5. **Protect Drive edits when retaining Undo and Redo. Owner decision, then Sol.** See `dev/app/app-drive.js:186–196,261–306`, `dev/app/app-season.js:28–34,156–165,348–369`, `dev/app/season.js:1649–1669`, and `dev/app/test/undo-autosave-browser.test.js:34–54`.

   A plain upload can finish without reopening the file. Both a merged body and a differing server-confirmed body can trigger refresh when the edit sequence still matches. An edit made during the upload skips that refresh. The passing test reopens a serialization of the identical local season and exercises Undo only.

   A synthetic check using the production diff, merge and Undo functions confirmed data loss in memory. Two copies each added a different person's mark on the same previously empty night. Drive's merge kept both without a conflict. Undo then applied the original whole-night deletion, taking the merged count from two people to zero. A subsequent save could persist that deletion. Redo can likewise replay a superseded value.

   After the owner selects the history rule below, add cases for identical data with both stacks populated, a remote-only sibling on the same date, and a same-field conflict resolved in Drive's favor. Check the remaining marks and values after Undo, Redo and a dropdown jump. Preserve edits made during upload and clear both stacks on an ordinary file open. Run `undo-autosave-browser`.

   A separate, pre-existing issue is visible at `app-drive.js:285–292`. A synchronous recovered-body refresh increments `seq` in `setSeason`. The second `editedSince()` then sees the refresh itself and can take the remerge branch. Track this independently of the Undo correction.

6. **Record the update baseline. Routine triage for Sol.** See `dev/app/test/update-autosave-browser.test.js:67–84,102–115` and `dev/app/test/lib/pw-dialog-compat.js:12–23`. The three existing failures belong to separate update-test work.

   - **Cancelled save.** The test chooses Stay here on an unapplied roster edit and expects the same page, dirty data, and no handoff. Its registered accept handler can choose Apply and continue before the test clicks Stay here.
   - **Carried session.** A malformed handoff should download a timestamped recovery file, explain the recovery in the app dialog, and clear the storage key. The accept handler can close the explanation before the test reads it.
   - **Club year.** Automatic save should wait silently on a yearless CSV. Two manual saves should ask for the year once and download, and a later held Person edit should wait for Apply. The compatibility layer forwards a one-field app form as a prompt, so the handler can count and answer the same form the test tries to fill.

   These are likely dialog-handler races from source inspection. The baseline comparison comes from the handoff. For a later baseline check, run `update-autosave-browser` alone.

## Decisions for the owner

- When Drive changes data covered by a local Undo or Redo step, may the app discard history that is unsafe to replay? I recommend retaining valid history on each stack up to the first unsafe step, dropping that step and the older steps behind it, and explaining the shortened history. Identical refreshes retain both stacks. Preserving every independent edit within an overlapping step would require rebasing the patches and warrants a separate design decision.

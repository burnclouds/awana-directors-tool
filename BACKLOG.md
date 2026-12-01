# Backlog: the one list (unified 2026-11-14)

This is the only place open work is tracked. The two review files in `docs/reviews/` are records, not lists. Things built, fixed or closed are archived, newest first: `docs/retired/BACKLOG-done-2026-11-22.md` (N37, N46, N52, N55, N59–N62, N64–N67 and N69), `docs/retired/BACKLOG-done-2026-11-20.md` (everything closed up to 2026-11-19, including the old State notes, the volunteer-absences design and the full N37 text), `docs/retired/BACKLOG-done-2026-11-19.md` and `docs/retired/BACKLOG-full-2026-11-14.md`; the version before the 2026-11-14 rewrite is `docs/retired/BACKLOG-2026-11-14-before-unify.md`. What changed in each version is in `CHANGELOG.md`. To find a closed item by its ID (N9, N38, S11, ...), search the archive files.

## How to use it

- Every item has an ID and a checkbox. `[ ]` open, `[x]` done. When an item is done, tick it with the date, version and test. At release time, document completed work in the changelog, regenerate the version history, then move completed entries and their publication notes to `docs/retired/BACKLOG-done-<date>.md` before building the public backlog.
- **Check** says how the item was last verified. `V 2026-11-14` means verified against the code that day; the test name is the thing that turns red when it is fixed.
- Open items that can be checked without a browser have a check in `dev/app/test/backlog-open-items.test.js`. That file lists them in `OPEN`; the run stays green while they are open and goes RED ("now passes: close it in BACKLOG.md") the day one is fixed. When you fix an item: remove it from `OPEN`, tick it here.
- Priority: **P0** before the next club night; **P1** a leader can be hurt by it (privacy, wrong paper); **P2** wrong or missing content on a printout or screen; **P3** polish and cleanup; **W** waiting on a date or an answer.

- Record the current stage on the item's Stage line and in the item's handoff file (`docs/handoff/`). At Stage 3, resume from the item's handoff file.

## State on 2026-11-26

- **Branch:** this worktree is on `playtest` at `2946cf0`.
- **Dev and deploy app version:** 1.51.21b, build 2026-11-23 (`dev/app/index.html` and `deploy/app/index.html`).
- **Live root on `origin/main`:** `deploy/app/index.html` says 1.51.21b, build 2026-11-23 (commit `b678106`, "live build"); 1.51.20 is `9fe16a1`. Read from this clone's `origin/main` ref without fetching; what GitHub Pages serves now was not checked.
- **Playtest:** 1.51.21b-playtest.3 under `deploy/playtest/` (`ff445aa` on `origin/main`, built from playtest commit `9a46d8f`).
- **Closed items of 2026-11-20 and 2026-11-22** are in the matching files under `docs/retired/`.
- **Names check (carried over from 2026-11-22, not re-verified):** the `ff445aa` commit message says it was clean. It was not re-run for this note; the real data file is not in this worktree.
- **Tests:** none run for this update. The latest recorded sweep is in the Sweep section below.
- **Pushing from this machine (carried over from 2026-11-22, not re-verified):** `gh` is signed in; use `git -c credential.helper= -c credential.helper='!gh auth git-credential' push origin public:main`. The guard `.git/hooks/pre-push` (only `public` may go to `main`) is enabled and tested. Every push is asked for first.
- **Skipped at the 1.51.18 and 1.51.19 releases (carried over from 2026-11-22, not re-verified):** the names check (`node dev/tools/check-docs-for-names.js <real-data.json>`, which needs the real data file, not on this machine) was not run before those pushes; the version history was not republished to the private artifact link (README deploy step 6; the page there is at 1.51.16).

## Open work

Each item in this section has a publication note directly below it. Use `<!-- publish: Public title | Anticipated scope -->` for a scrubbed, public-facing summary. Use `<!-- publish: private -->` for security-related or sensitive work. Keep real names, identifiers, club details, file paths, and screenshots out of the public fields. The deployment builds `backlog.html` from those fields. When completed work ships, move it to the archive with its publication note.

See the [unified implementation and test plan](docs/superpowers/plans/2026-11-23-unified-open-backlog-plan.md) for dependencies, sequencing and verification across the five open items.

- [x] **N91. Volunteer list by assignment or group. P3. Closed 2026-12-01 (owner). Built on playtest: binder list with name and one phone (manual, then mobile, then home); Person tab entry for the manual phone; merge clear-wins and masked History and summary (4b77080, 9bcb76c, d30ad13, af21958, 8ce212b, 89ab6c9). The merge conflict screen shows both numbers unmasked, by decision: the leader must see both to choose.** Original text: Keep a list of volunteers sorted by assignment or group, for printing and for the director's use. It lists adult contact details. Decisions (owner, 2026-11-30): the purpose is that volunteers can contact each other. Each binder gets each volunteer's name and one phone number. The phone is the primary one: a manual number entered on the Person tab always becomes primary (there is never a manual number that is not primary); otherwise the default is mobile, then home (Planning Center has no primary phone for adults). Work, other and email are not shown. This replaces the earlier "contact details off paper by default" rule for volunteer binders. Location codes work anywhere in the app. Volunteer data gets the same privacy review as child data. Not part of N87. Stage: Opus privacy review done 2026-11-30 (subagent): remove the existing contact list from binders and fix what it prints; it must be re-run against the one-number design before build.
  <!-- publish: private -->
- [x] **N92. Statistics tab: keep column widths the same across views. P3. Done in 1.51.22 (playtest commit 989c535; browser check in stats-nights-browser).** The Night by night table changes column widths when you switch between Whole season, Q1 and Q2: the Children and Adults columns move and the figures shift. Keep the widths fixed so the table does not jump.
  <!-- publish: private -->
- [x] **N98. Review sign-off dates: scope, wording and Confirm coverage. P2. Done 2026-12-01 on playtest (c37843e): the button is on the Validate tab; the season end and confirmed coverage are saved in the file (and logged in History), so they stay; the dialog reports what each action did; the calendar message says what to do. Tests: review-signoff-scope-browser 3 passed, signoff-review-browser 5 passed.** Original report: (1) The "Review sign-off dates" button sits on the Attendance bar and opens a file-wide review (season end, calendar coverage, 883 items), not the selected person; it does not explain what it is for. Either move it under the Validate tab, or scope it to the selected person. (2) The row text "Club calendar coverage needs review" does not say what to do. Reword it, and say what Confirm coverage does. (3) After clicking Confirm coverage nothing visibly changes, and the page says "Enter a season end" first. Show the result (how many items were cleared) and what is still needed. Work this after the current item.
- [ ] **N97. Location codes for any visible object, on every screen. P2, approved 2026-11-30.** A precise code for any visible object, anywhere in the app. Entry through the search box and Debug stays as it is. Rules (owner): a code carries only the tab, the row (by UUID, or position) and enum view values. It never carries names, labels, phones, emails or any other private text, so label text is dropped. The "leaders only" line on volunteer sheets is optional (acceptable, not required). Build after the N91 re-review is accepted.
- [x] **N93. Debug: go to a location from the search box, and highlight the exact item tagged. P3. Done 2026-11-30 on playtest (dbb73fe, f8fe9da).** With the Bug switch on, a location code typed in the search box opens its place (search-location-browser, 2 passed). The exact row is highlighted by the child's UUID or row position (location-row-browser, 3 passed). "Tag" means the target a code points to, not a separate kind of tag.
  <!-- publish: private -->
- [x] **N94. Statistics: time-frame filter (This quarter, Club year to date, All time to date). P2, approved design.** Done 2026-11-30 on `playtest` (commits `515bdd3`, `1fdc610`, `4349ac2`), in 1.51.22; not yet built or deployed. One control at the top of Statistics filters every section; default Club year to date. All time to date stops at today; awards recorded by hand (no date) count only there. Points show each quarter and the year to date. Night by night follows the frame (the Q1–Q4 buttons are gone). Items dated after today warn on Validate and are never counted. Design: docs/superpowers/specs/2026-11-30-statistics-timeframe-design.md; plan: docs/superpowers/plans/2026-11-30-statistics-timeframe.md. Tests: `stats-frame.test.js` (13 passed), `validate-future.test.js` (5 passed), `stats-nights-browser.test.js` (15 passed, Playwright, invented test club).
  <!-- publish: private -->
- [x] **N95. To do note row layout. P3. Done 2026-11-30 on playtest (dbb73fe, checked on the real To do list at 390 and 1280 wide: 74863c6).** In the To do list, the Where column is too narrow: the person link and class wrap onto many short lines and words break mid-word ("Clubbe / r"), and the Go, Edit, Reply, Hide and Clear buttons run past the right edge of the card. Give Where a usable minimum width and let the buttons wrap or scroll inside the card. Seen on the To do tab with a note on a child's record (name left out here).
  <!-- publish: private -->
- [x] **N96. To do: a note made on a child's Person page has an empty Child. P2. Done 2026-11-30 on playtest (d8652a2): a note saved without a child names the one roster child in its Where trail. Test: todo-note-child-browser (3 passed). The new-note case was not reproduced; the fallback covers notes already saved.** The note records the Person page in its Where trail but not the child, so the Child column shows a dash. Set the child from the Person page when the note is made. Also fall back to the name in the Where trail for notes already saved without one. Seen with a note from the Person page's HangGlider Progress entry (child name left out here).
  <!-- publish: private -->

- [x] **N3. Make a club calendar in the app, with no Excel or CSV import.** Built on playtest (see the N3 handoff); ships in 1.51.22. Browser checks passed 2026-11-30 (calendar-maker 3, calendar-correction 16, drive-inplace 33, drive-autosave 23). The earlier pause (2026-11-18) is history. Original scope: A quick way to create and print the calendar: pick the club day (day of week), the first and last club night, then edit any night by hand (theme, no club, event, end of quarter), with holiday detection. The calendar maker and calendar safety plans are linked from the unified plan. Example: the club's Excel calendar sheet (Mike's screenshot of 2026-11-18).
  <!-- publish: Club calendar builder | Large, 2–4 days. Generate club nights, handle holidays and exceptions, and support editing and printing. Paused while print work is underway. -->

- [x] **N68. Review pace thresholds. Closed 2026-12-01 (owner): thresholds kept.** First review 2026-11-30: keep the thresholds (GOAL 1, SLOW 0.5, WATCH 0.75, WINDOW 4, MIN_NIGHTS 3, QUIET 3, FIRST_NIGHT 3). Reinvestigate at the end of the current quarter: run `dev/tools/pace-thresholds-report.js` on the real club file and record any change separately. The end date is the last club night of the current quarter in the real calendar (the invented test calendar's Q2 ends 2026-12-16, for reference only).
  <!-- publish: Review progress pace thresholds | Small, under half a day once enough sign-off history is available. Check whether the existing thresholds reflect typical progress. -->

- [x] **N70. Share a location code from the Bug button.** Done on playtest (4f0d169, aa8856c, 5aee6a7); browser checks 12 passed (bug-button-browser); privacy review (subagent, 2026-11-30): ship, no names or contact details in codes. Deferred for planning. Let a user click a spot, copy a code, and send it with their description outside the app. Add a code entry field in Debug that opens the closest matching screen and highlights the target when available. Include the active view filters, such as the attendance night, class and attendance status, or the report and quarter. Restore supported filters without changing saved settings or records. Show which requested filters or targets were unavailable in the recipient's file.
  <!-- publish: Shareable bug location codes | Deferred. Copy or open a code that restores the screen and its filters across club files. Estimate after planning. -->
  - General codes must work across organizations and with different or partial club files. Leave names and roster identifiers out of general codes. If exact-person navigation is added later, make it opt-in and resolve a random record ID only within the matching organization and file. Fall back to the general area when the record is unavailable.
  - Keep the discussion and status tracking outside the app for new reports. Decide how to present existing reports during planning.

- [ ] **N71. Integrate the Planning Center API for roster updates.** Fetch the data needed for the existing Planning Center update workflow directly in the app, so users can update without exporting a file. Keep Planning Center CSV import available as an option. Preserve the existing review and apply workflow. During planning, verify that the API exposes the fields needed by the current import and determine how each organization authorizes access. [Planning Center developer documentation](https://www.planningcenter.com/developers)
  <!-- publish: Direct Planning Center updates | Planned. Fetch roster updates through the API and keep Planning Center CSV import as an option. Estimate after planning. -->

- [ ] **N72. Cross-check attendance and sign-offs with Planning Center Check-Ins.** Match the Planning Center event, session and person to the local club night and roster. Show discrepancies between Check-Ins and AWANA attendance for review. Keep unmatched or unavailable Check-Ins data distinct from a confirmed discrepancy.
  <!-- publish: Verify attendance and sign-offs | Planned. Compare Planning Center Check-Ins with club attendance and flag sign-off dates worth reviewing. Estimate after planning. -->
  - Limit both the Check-Ins comparison and sign-off warnings to the current season in the open file. Use the app’s effective season start and rollover boundary to exclude earlier-year attendance and carried-forward sign-offs. A sign-off on a non-club date within the current season still qualifies for review.
  - Flag a dated sign-off on a date that was not a club night or on a club night when the child was not marked present. Start with the local calendar and attendance so this check can work before Check-Ins is connected. Skip sign-offs marked as having no known date.
  - Show the child, date and section so a leader can verify the student and date. Both cases can be legitimate. Warnings are for review and never block, move or change a sign-off or attendance mark.
  - See the [N72 implementation and test plan](docs/superpowers/plans/2026-11-23-check-ins-attendance-signoffs-plan.md).

- [x] **N74. Require an explicit deployment channel.** Done: the builder and its callers require the channel; in 1.51.22.
  <!-- publish: private -->
  - Stage, 2026-11-25. Builder and callers implemented. The live-only CI content check follows the N73 commit. Verification uses `make-deploy.test.js` and `deploy-stamp.test.js`.

- [x] **N84. Extract the report controller from `app.js`. P3, approved for 1.51.22. Done 2026-11-30 on `playtest` (`889d31c`, test fix `e6885b7`), in 1.51.22; not yet built or deployed.** Move the report rendering path (`renderBundle`, `renderReport`) behind the existing `App` entry points, keeping IDs and selected filters. Acceptance requires the report and print checks to pass with the existing buttons and IDs.
  <!-- publish: private -->
  - **Stage:** 4 verified 2026-11-30. Browser: reports-subtabs 10, reports-cleanup 18, reports-new 8, print-clean 21, print-layout 6, print-rows 8, print-blank-dates 4, field-reports 5, stats-nights 15 (all passed, Playwright, invented test club). Node: replay-report 4, print-b7 5, print-b9-items 10, print-no-explanations 6, attendance-fill-print 3, teams-report-order 7 (passed). reports-season skipped (needs real files).

The 2026-11-21 screenshot references are filenames in the local, Git-ignored `backlog screeshots/` folder.

## W: waiting on a date or an answer

- **Mike:** a path to the real data file so the names check can be run (or his word that it is not needed); whether the version history should keep being republished to the private artifact link; a phone look at the new Debug sections (Records that look wrong, Readable copy) and at the greyed-out Print button on a report with nothing to print.
- **A date:** about 2026-11-25 for N68 (pace thresholds).
- **Mike (open from the 2026-11-20 list):** N62 (where the coloring sheet PDFs are and how a night's sheet is picked). Answered 2026-11-20: N50, N55/N61, N56 (all three), N57 (merge confirmed, blanks wanted), N59, N60.

## Decided not to build / by design

- **Planning Center Calendar integration.** Skip for now. Revisit only if verifying definite no-club dates becomes worth the integration work.

- Taller attendance rows (Mike: not needed).
- **B5. No Photos list prints the Medical Notes field as "Parent note": by design (Mike, 2026-11-14).** Whoever holds the list is cleared for the full PII/PHI set. Pinned by `backlog-open-items` B5-by-design so it is not "fixed" later.

Photo-to-progress agent and the patch import; sibling / household emergency contacts; fill-down; GitHub setup; friend placement and the Visitor tab; the combined Person/Progress view; color-team per-class rules and a separate mid-quarter move; a browser draft for crash safety (R9, covered by the unsaved-edits words and Save bar); splitting `app-season.js` (R14 part B); rewriting git history while there is no remote (rule, updated 2026-11-16: every push comes with the documentation for that release brought up to date (CHANGELOG entry, the How it works text in `dev/app/index.html`, `docs/DATA-FORMAT.md` for any data change, the README test list and this backlog), and `dev/tools/check-docs-for-names.js <real-data.json>` is run first. The public repo holds one snapshot (branch `public`, pushed as `main`); the private history on local `main` is never pushed).

## Sweep

Latest full sweep **2026-11-19** (`sh dev/tools/run-tests.sh`, with Playwright, on the final 1.51.18 source): **268 ok, 3 skipped, 0 failed.** The 3 skips (`anonymized-data`, `browser`, `reports-season`) need real files. The older sweep notes are in the archive.

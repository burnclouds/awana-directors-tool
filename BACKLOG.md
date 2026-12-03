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





- [ ] **N71. Integrate the Planning Center API for roster updates.** Fetch the data needed for the existing Planning Center update workflow directly in the app, so users can update without exporting a file. Keep Planning Center CSV import available as an option. Preserve the existing review and apply workflow. During planning, verify that the API exposes the fields needed by the current import and determine how each organization authorizes access. [Planning Center developer documentation](https://www.planningcenter.com/developers)
  <!-- publish: Direct Planning Center updates | Planned. Fetch roster updates through the API and keep Planning Center CSV import as an option. Estimate after planning. -->
  - Status (2026-11-30): built in dev and on the playtest branch: roster review (read a signup, link an attendee, show proposed changes), Apply as pending changes, stored links, organization ID on Options. Live reads were checked with a personal access token; the browser sign-in is not working yet.
  - Blocker 1: the browser cannot call the Planning Center API (no CORS permission for our site). The sign-in and every browser call fail with "Failed to fetch." Options: a small proxy on the home server (also holds any client secret), or scripts that write a file the app reads. Decide before more browser work.
  - Blocker 2: no OAuth application yet. It needs an Organization Administrator to create it in the Planning Center developer area; the file's ID is a personal access token app ID, and Planning Center returns 401 for it at sign-in. Redirect addresses to register: the live and playtest app pages (no index.html).
  - Local test path: a personal access token can be pasted on localhost only (dev), not deployed. Use read-only calls. The real club signup is in the report, not in this file.
  - Not done: person-level identity links for Check-Ins (waits on a parity check with a live Check-Ins event), status changes (deliberately excluded), version bumps before release.

- [ ] **N72. Cross-check attendance and sign-offs with Planning Center Check-Ins.** Match the Planning Center event, session and person to the local club night and roster. Show discrepancies between Check-Ins and AWANA attendance for review. Keep unmatched or unavailable Check-Ins data distinct from a confirmed discrepancy.
  <!-- publish: Verify attendance and sign-offs | Planned. Compare Planning Center Check-Ins with club attendance and flag sign-off dates worth reviewing. Estimate after planning. -->
  - Limit both the Check-Ins comparison and sign-off warnings to the current season in the open file. Use the app’s effective season start and rollover boundary to exclude earlier-year attendance and carried-forward sign-offs. A sign-off on a non-club date within the current season still qualifies for review.
  - Flag a dated sign-off on a date that was not a club night or on a club night when the child was not marked present. Start with the local calendar and attendance so this check can work before Check-Ins is connected. Skip sign-offs marked as having no known date.
  - Show the child, date and section so a leader can verify the student and date. Both cases can be legitimate. Warnings are for review and never block, move or change a sign-off or attendance mark.
  - See the [N72 implementation and test plan](docs/superpowers/plans/2026-11-23-check-ins-attendance-signoffs-plan.md).
  - Status (2026-11-30): the local sign-off review, the club time zone (default Eastern), the season end prompt and the Check-Ins comparison panel are built. The Check-Ins path and the event-times listing were checked read-only; the panel shows "not linked" until identity links exist.
  - Blocked by the same two items as N71 (browser access to the Planning Center API, and the OAuth application). The Check-Ins panel needs both before it can compare live data.
  - Next when unblocked: verify the Registrations person ID matches the Check-Ins person ID on a real session, then store person-level links.
  - Limit both the Check-Ins comparison and sign-off warnings to the current season in the open file. Use the app’s effective season start and rollover boundary to exclude earlier-year attendance and carried-forward sign-offs. A sign-off on a non-club date within the current season still qualifies for review.
  - Flag a dated sign-off on a date that was not a club night or on a club night when the child was not marked present. Start with the local calendar and attendance so this check can work before Check-Ins is connected. Skip sign-offs marked as having no known date.
  - Show the child, date and section so a leader can verify the student and date. Both cases can be legitimate. Warnings are for review and never block, move or change a sign-off or attendance mark.
  - See the [N72 implementation and test plan](docs/superpowers/plans/2026-11-23-check-ins-attendance-signoffs-plan.md).
- [ ] **N106. Add adults to the Class room attendance sheets.** Mike (2026-12-03). The class room attendance sheets list children only; adult volunteers should appear too.
  <!-- publish: private -->
- [ ] **N107. Undo and Redo survive auto-save; a history list beside them.** Mike (2026-12-03). An auto-save during a run of 8 attendance changes changed the unsaved-edit count and reversed the Undo and Redo steps. Auto-save must not change the undo history. Add a dropdown (up to 10 steps) between Undo and Redo, like Microsoft Office, so the user can jump back to any of the last 10 steps.
  <!-- publish: private -->
- [ ] **N108. Unsaved edits list says what changed, and who for attendance.** Mike (2026-12-03). The list shows only 'Attendance 12/2' eight times. Each entry should say what changed (for attendance: the child or adult, the date and the mark), in the order made.
  <!-- publish: private -->
- [ ] **N109. One unsaved indicator, clickable.** Mike (2026-12-03). The 'unsaved edit' pill and the dot both show the same count and both open the list, so one is redundant. The pill is not clickable like the dot. Recommendation from Mike: keep one, make it clearly a button (preferred: the pill, clickable). Pick one before building.
  <!-- publish: private -->



The 2026-11-21 screenshot references are filenames in the local, Git-ignored `backlog screeshots/` folder.

## W: waiting on a date or an answer

- **Mike:** a path to the real data file so the names check can be run (or his word that it is not needed); whether the version history should keep being republished to the private artifact link; a phone look at the new Debug sections (Records that look wrong, Readable copy) and at the greyed-out Print button on a report with nothing to print.
- **A date:** about 2026-11-25 for N68 (pace thresholds).
- **Mike (open from the 2026-11-20 list):** N62 (where the coloring sheet PDFs are and how a night's sheet is picked). Answered 2026-11-20: N50, N55/N61, N56 (all three), N57 (merge confirmed, blanks wanted), N59, N60.

## Decided not to build / by design

- **Planning Center Calendar integration.** Skip for now. Revisit only if verifying definite no-club dates becomes worth the integration work.

- **N9 roadmap closed 2026-12-03 (Mike).** Built or dropped: points 1, 4, 5, 6 (no module split), 7, 8 (offline chip), 9, 10, 13; 12, 14 and 15 dropped. Parked: N9.8's protection of unsaved in-memory work when offline (R9, not built). Nothing else in N9 is open.

- Taller attendance rows (Mike: not needed).
- **B5. No Photos list prints the Medical Notes field as "Parent note": by design (Mike, 2026-11-14).** Whoever holds the list is cleared for the full PII/PHI set. Pinned by `backlog-open-items` B5-by-design so it is not "fixed" later.

Photo-to-progress agent and the patch import; sibling / household emergency contacts; fill-down; GitHub setup; friend placement and the Visitor tab; the combined Person/Progress view; color-team per-class rules and a separate mid-quarter move; a browser draft for crash safety (R9, covered by the unsaved-edits words and Save bar); splitting `app-season.js` (R14 part B); rewriting git history while there is no remote (rule, updated 2026-11-16: every push comes with the documentation for that release brought up to date (CHANGELOG entry, the How it works text in `dev/app/index.html`, `docs/DATA-FORMAT.md` for any data change, the README test list and this backlog), and `dev/tools/check-docs-for-names.js <real-data.json>` is run first. The public repo holds one snapshot (branch `public`, pushed as `main`); the private history on local `main` is never pushed).

## Sweep

Latest full sweep **2026-11-19** (`sh dev/tools/run-tests.sh`, with Playwright, on the final 1.51.18 source): **268 ok, 3 skipped, 0 failed.** The 3 skips (`anonymized-data`, `browser`, `reports-season`) need real files. The older sweep notes are in the archive.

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
- [x] **N99. Save any print option to Google Drive.** Declined by Mike (2026-12-02): no PDF capture or external PDF library; the idea is dropped. Every print or print-preview option in the app (reports, bundles, binders, sign-off sheets, calendars and the other printable pages) gets a Save to Google Drive button beside Print. The saved file is a PDF of the same pages the print would make, in a folder the club chooses, and the app shows the file name and where it went. Print stays as it is. Needs the existing Drive connection and the same sign-in and failure messages as the other Drive saves (N9.9).
  <!-- publish: private -->
- [x] **N100. Clear a date field with Delete or Backspace.** Done 2026-12-02 on playtest (`f54254b`). Mike (2026-12-02). In any date box (for example Given, Announced and the Blue Jewel dates), pressing Delete or Backspace clears the whole date, not one character. Empty stays empty, and the change is saved like any other edit.
  <!-- publish: private -->
- [x] **N101. Person tab: show earned and completed Blue Jewels differently.** Done 2026-12-02 on playtest (commit on playtest, see its CHANGELOG line). Mike (2026-12-02). A Blue Jewel that is earned but not yet completed (not announced and not given) shows as a green box. A completed one (earned, announced and given) keeps the existing box. The difference is visible on the Person tab's Blue Jewel boxes, with the wording and key kept for screen readers.
  <!-- publish: private -->
- [x] **N102. Person tab: a large name box that stays on screen while the progress sheet is scrolled.** Mike (2026-12-02). A larger name box floats above the progress sheets on the Person tab, so the child's name stays visible while entering progress further down. Done 2026-12-02 on playtest: the name is a sticky heading at the top of the progress sheet.
  <!-- publish: private -->
- [x] **N103. Person tab opens on Clubbers only.** Mike (2026-12-02). The Person tab's default filter is clubbers only, not everyone. Done 2026-12-02 on playtest (CHANGELOG line).
  <!-- publish: private -->
- [x] **N104. Progress tab: Blue Jewels at the top of the Sparks sign-offs.** Mike (2026-12-02). On the Progress sheet (not the printables), the Blue Jewels block moves to just under the Wings sign-off, above the other sign-offs, for Sparks. Done 2026-12-02 on playtest (CHANGELOG line).
  <!-- publish: private -->
- [x] **N105. T&T Silver and Gold: both sets of sections are needed.** Mike (2026-12-02, screenshot `dev/screenshots/Silver-Gold in two parts.png`). The Silver 2 award appears as two blocks (sections 2.1 to 2.4 and 2.5 to 2.7), each with its own Given box and check mark. Either part currently marks Silver as earned; both should be needed. Findings so far: the catalog defines each Silver and Gold unit as one block of 5 or 7 sections (`catalog.js`, `tntTemplate`), and progress keys are per block (`season.js` setProgress, app-season.js key = block + '.' + item). The split into two parts is not explained yet; it is the next thing to find. Done 2026-12-02 on playtest: the check mark needs every section of the unit; each part keeps its Given box (N59).
  <!-- publish: private -->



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

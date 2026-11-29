# N84 implementation plan — extract the report controller

Astra planning checkpoint for Sol. Baseline is `playtest` at `889d31c`. All line ranges below refer to that commit, before the edits. [Master plan](2026-11-27-n84-report-controller-master-plan.md)

The owner approved D1–D7. Read both files through one source-test line. Name the controller `app-reports.js`. Add three load-order checks. Ship in 1.51.22. Preserve the mixed `today` and `showTab` calls. Fix the README script order. The prerequisite commit is already on `playtest` at `889d31c`.

## 1. Establish the controller boundary in place

| File and baseline lines | Edit |
| --- | --- |
| `dev/app/app.js:2284–2295` | Immediately after `App.loadData`, expose `App.reportHost` with `setQuarter`, `setClubTitle`, `autoClub`, `renderRoster`, and a getter and setter for `locationQuarter` backed by `locationReportQuarter`. Its declaration and updates at 41, 52 and 2285 stay in the shell. |
| `dev/app/app.js:979–1445, 1483–1608, 1610–1612, 1616–1644, 2458–2523` | Bind controller reads to `App.master`, `App.calendar`, `App.rotation`, `App.settings` and `App.reportHost.locationQuarter`. Read through these getters at call time. Preserve context keys in the object literals at 999, 1111–1112, 1176, 1234 and 1396. The host handles the private calls at 1612 and 1617–1618. Use `App.touch()` and `App.refresh()` at 1642. |
| `dev/app/app.js:1134–1136, 1538, 1590–1592, 2521` | Capture `App.today` and the original `App.showTab` once at controller initialization. Use the captured date function at 1136 and the captured tab function at 1538, 1590 and 1592. Preserve existing dynamic `App.today()` calls, including class-print quarter selection at 1135, and dynamic `App.showTab('reports')` in `bindGo` at 2521. The latter goes through the flag pop-up wrapper at `dev/app/app-flagpop.js:40`. |
| `dev/app/app.js:223–231, 325–332, 477–494, 1613–1615, 2284–2295` | Register `App.reportCtl` in the controller with `render`, `syncQuarter` and `coverKept`; the last reports `!!coverPacket`. Wire refresh at 229 through optional controller dispatch, the warning link at 331 through `App.showReport('pcChanges')` after hiding the warning, 483 through `App.closeCoverPacket?.('hide')`, 1614 through `App.reportCtl?.syncQuarter()`, and the refresh predicate at 2292 through `App.reportCtl?.coverKept()`. |
| `dev/app/app.js:494, 979, 1893, 2000, 2201, 2218, 2229, 2243, 2277, 2352, 2451–2452` | Keep the shell callers on a local `renderReport` forwarding const near 979, initialized before the trailing refresh. While the controller is still in this IIFE, use the original render function through `App.reportCtl` and introduce the same-name forwarding const only when the function is moved out. |

Run the closest checks for the in-place boundary before moving the code. Ensure the shipped controller remains one extraction so its shared state, print and Binders paths initialize together.

## 2. Move the controller and wire the page

1. Create `dev/app/app-reports.js`, line 1 registering `app-reports.js` at `1.0.0`, then an explanatory comment and a single IIFE. Bind `window.App`, `App.esc`, a local ID lookup and `Model.X` inside the IIFE. Move the ranges in step 1 in their original order, including the title-listener comment at 1616 and the Binders dialog at 2458–2523. Register `App.reportCtl` in the new file after the controller declarations. Keep date-box defaults (1446–1482), the Options click listener (1609), the Roster quarter listener and club initialization (1613–1615), and generic date-print listeners (2453–2457) in `app.js`.
2. In `dev/app/index.html:867–869`, insert one script tag immediately after `app.js` and before `app-ask.js`. The page starts with Reports hidden at `index.html:242`, so the startup refresh at `app.js:2451–2452` can precede controller initialization. Keep load order ahead of `app-stats.js` (initial list rebuild at `app-stats.js:139–144`) and `app-flagpop.js` (wraps `App.showTab`).
3. In `dev/app/test/versions.test.js:31–35`, add `['app-reports.js', 'app.js']`, `['app-stats.js', 'app-reports.js']` and `['app-flagpop.js', 'app-reports.js']` to the existing pairs. In `dev/app/test/backlog-open-items.test.js:23`, read `app-reports.js` followed by `app.js` into the same source string on one line. Preserve both B3 assertions at 66–73, the `bindGo` callback ending they slice, and the `renderBundle` / `setPageStyle` order.
4. In `README.md:413`, insert `app-reports` immediately after `app` in the script-order sentence. The current sentence already lists `save-receipt` in the correct position. Preserve that entry and the passing README test list.

## 3. Release records

- Bump `dev/app/app.js:1` from `1.77.18` to `1.77.19`. Add an N84 internal entry after `CHANGELOG.md:8` under `1.51.22 (unreleased)` describing the Reports drawing and printing code move.
- `dev/app/index.html:6–7` already holds the 1.51.22 release base. Use the release team's letter bump when the changed candidate would reuse an existing app-version/build pair, per `make-deploy.sh:566–575`. Apply any selected suffix consistently to the source meta and top changelog heading, and run `release-consistency.test.js`. Keep the changelog unreleased and leave candidate generation to the release step.
- In `docs/superpowers/plans/2026-11-27-backlog-finish-plan.md:69, 85, 89, 148, 168, 180`, record the 1.51.22 decision in the N84 entry and D5, mark the prerequisite met, place N84 before release verification, and remove it from the post-release and deliberately open lists. Preserve the N82 dependency. In the reconciled `BACKLOG.md`, update the N84 Stage and tick it once accepted with date, version and tests. The current `BACKLOG.md:24–61` open-work list lacks N84. Use the T1 reconciliation to bring over the canonical entry. Master-plan line 84 is a reference for that source, so refresh the range after T1.
- Record implementation checkpoints in the active handoff format. Record missing `/status` readings as unavailable.

## Acceptance and closest tests

- Compare `App.fillReportSel`, `App.setPageStyle`, `App.locationViews.reports`, `App.reportOptions`, `App.closeCoverPacket`, `App.isCoverPacketOpen`, `App.hasCoverPacket`, `App.openCoverPacket`, `App.closeClassPrint`, `App.openClassPrint` and `App.showReport` against the baseline for names and arguments. Keep the `App.drawStats` update. Verify location link round-trips retain group, class, order, books, blanks, no-book, lessons and quarter. Exercise bundle and class-print quarter persistence, the Roster picker and the Planning Center warning link.
- Check Binders uses the current bundle after Options edits, page selection and print style refresh after drawing, and the busy dialog always closes. Keep `renderReportCore(); pagePick();` inside the B3 scan window in `renderReport` and inside the `try` in `renderBigReport`. Check that packet Print stays disabled until the draw matches. Review the diff for identical DOM IDs, classes, visible text, option values, print CSS and existing stored-data behavior. The `index.html` diff is limited to script wiring and any release metadata. Compare `git diff -- deploy/` before and after.
- Run the master plan's Terser scope scan (§g.1, from `dev/app`) before and after. The controller's free identifiers must be limited to the documented browser and JS globals and `Reports`, `Model`, `Calendar`, `Teams`, `TeamPlan`. `app.js` may lose globals. Check that no moved report functions or `bindGo` remain in `app.js`, and review remaining same-name locals in their own scope. From the repository root, run `node dev/tools/minify.js dev/app/app-reports.js "$n84_tmp/app-reports.min.js"` and the equivalent for `app.js`, then `node --check` on both outputs. Set `n84_tmp` to a temporary directory outside the checkout.

Run these commands from the repository root. The browser rows use Playwright and invented fixtures. Capture browser pass counts on the baseline and compare after the move.

| Checkpoint | Closest commands |
| --- | --- |
| Boundary wiring and app-only boot | `node dev/app/test/versions.test.js`, `node dev/app/test/playtest-channel.test.js`, `node dev/app/test/save-outcome.test.js`, `node dev/app/test/reports-subtabs-browser.test.js` |
| Script order, B3 and release | `node dev/app/test/docs-in-step.test.js`, `node dev/app/test/versions.test.js`, `node dev/app/test/backlog-open-items.test.js`, `node dev/app/test/release-consistency.test.js` |
| Report and print logic | `node dev/app/test/bundles.test.js`, `node dev/app/test/cover-packet.test.js`, `node dev/app/test/coaches-binder.test.js`, `node dev/app/test/print-b7.test.js`, `node dev/app/test/print-b9-items.test.js`, `node dev/app/test/print-no-explanations.test.js`, `node dev/app/test/attendance-fill-print.test.js`, `node dev/app/test/teams-report-order.test.js` |
| Source scans | `node dev/app/test/wording.test.js`, `node dev/app/test/nodate-reads.test.js`, `node dev/app/test/dead-code.test.js` |
| Browser acceptance | Run `node dev/app/test/<stem>.test.js` for each stem below. |

- Reports and filters: `reports-subtabs-browser`, `reports-new-browser`, `reports-cleanup-browser`, `field-reports-browser`, `quarter-browser`, `club-title`.
- Big draws and page selection: `progress-class-popup-browser`, `cover-packet-browser`, `tonight-class-browser`.
- Binders and Options: `binders-dialog-browser`, `binders-paper-browser`, `bundles-browser`, `bundles-club-night-browser`, `coaches-notes-browser`.
- Print and accessibility: `print-layout-browser`, `print-clean-browser`, `print-rows-browser`, `print-pdf-n1-browser`, `print-blank-dates-browser`, `punch-margin-browser`, `progress-pdf-browser`, `progress-onepage-browser`, `progress-sheet-n56-browser`, `attendance-landscape-browser`, `a11y-browser`, `hidden-attr-browser`.

Planning baseline on `889d31c`: versions 5/0, docs-in-step 7/0, backlog-open-items 7/0 with zero open assertions, and save-outcome 5/0. The older README and save-outcome failures are resolved at this baseline. Release consistency passed its source checks and skipped deployed-file comparison while unreleased. Playwright was unavailable in the planning environment. Run `sh dev/tools/run-tests.sh --node-only` for broader Node verification if needed. The full suite is reserved for an owner-confirmed pre-commit run. The owner handles the names check before publishing. Use only invented TEST data for local verification.

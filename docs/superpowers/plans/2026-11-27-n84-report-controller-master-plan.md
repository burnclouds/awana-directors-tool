# N84 master plan: extract the report controller from `app.js`

Stage 1 · 2026-11-27 · `playtest` at `eeb9bc7` **plus the uncommitted working tree** (app.js, index.html, reports.js and others are modified, and `cover-packet*.test.js` are new). Line numbers refer to that working tree, not to the commit. Re-check them before the first edit if anything is committed or rebased first.

**Item (P3), from BACKLOG.md line 84:** move the report rendering path (`renderBundle`, `renderReport`) behind the existing `App` entry points, keeping IDs and selected filters. Acceptance: every report and print test passes unchanged, and no button or ID changes. Mike's decision (relayed 2026-11-27): in scope for 1.51.22. Note: `docs/superpowers/plans/2026-11-27-backlog-finish-plan.md` still records D5 as "After 1.51.22" (lines 69, 148, 168), and the BACKLOG entry still says "needs Mike's decision". Both are updated when N84 lands (step 7).

**Ground rules:** a pure move. No new button, ID, class, report, option, text or stored field. Nothing is written to the data file, settings or browser storage. Tests use only the invented TEST fixtures in `dev/test-data/`. No real data folder is opened. `deploy/` is not regenerated. Nothing is committed or pushed by the implementer without Mike.

## (a) The current code

Everything below lives inside the single IIFE in `dev/app/app.js` (opened at line 2, closed at 2524). The report code reads `app.js` closure variables directly, not through `App`. That is the main work of N84.

### The report region, `app.js` 979–1645 and 2458–2523

| What | Lines | Notes |
|---|---|---|
| `sel` (`#rSel`), `reportOptionsDialog` (`#reportOptions`), `reportFiltersChanged`, `previousReportTitle` | 980–981 | `sel` is also used bare at line 331 (outside the region, see below). |
| `RSUBS`, `subOf`, `rsub`, `lastIn` (report groups, `#rSubs`) | 984–986 | |
| Cover packet state: `classPrintId`, `coverId`, `coverPacket`, `coverPrevious`, `coverDraw`, `coverLock`, `isCover`, `coverIsCurrent`, `coverRooms`, `coverRoom`, `coverNightValid`, `coverItems`, `coverBundle`, `coverQuarter`, `coverKey` | 987–1002 | `coverPacket` is also read bare at line 2292 (`App.loadData`). |
| Class print state: `classPrint`, `standardClassBinder`, `isClassPrint`, `classPrintLabels` | 987, 1003–1010 | `standardClassBinder` calls `Reports.DEFAULT_BUNDLES()` at load time. |
| Binders state: `binderSel`, `binderPrefs` | 1011 | Written by the Binders dialog (2511–2521). |
| `applySub` | 1012–1019 | Shows or hides `#btnCoverPacket` and `#btnBinders`. |
| `fillReportSel`, `App.fillReportSel` (runs once at load) | 1021–1027 | `app-stats.js:144` calls `App.fillReportSel` after it pushes the Statistics report. |
| `bundleQ`, `reportQuarter`, `$('sQuarter').value = settings.quarter`, `bundleOf`, `printQuarter` | 1028–1032 | `reportQuarter` reads `locationReportQuarter` (an `app.js` `let`, line 41). |
| `validClassPrint`, `clearClassPages`, `tagClassSheets`, `isNightPack`, `#btnPackSlides` listener, `bundleItems` | 1033–1060 | |
| `renderPackColoringSheets`, `coverSelect`, `drawCoverPicker` | 1061–1110 | |
| `bundleContext`, `renderCover` | 1111–1120 | |
| **`renderBundle(b)`** | 1121–1151 | Calls `setPageStyle()` at 1150. Uses bare `today()` at 1136 and `App.today()` at 1135. |
| **`setPageStyle`** (print page setup: `@page` size and margins in `<style id="pageStyle">`), `App.setPageStyle` | 1153–1159 | |
| `bundleKey`, `drawingBig`, `psAll`, `psAuto`, `BIG_DRAW`, `psRooms`, `effectiveRoom`, `sheetCount`, `bigCount` | 1160–1177 | |
| **`renderReport()`** | 1178–1199 | Calls `pagePick()` at 1198. |
| **`renderBigReport(n)`** (the `#busy` pop-up draw), `#busy` cancel listener | 1200–1215 | Calls `renderReportCore(); pagePick();` at 1211, then writes `App.drawStats` (read by `app-tools.js:165`). |
| `printableSheets`, `printAfterLock`, `coverLabels`, `drawCoverPages`, `coverPrintReady`, `invokePrint` | 1216–1256 | |
| **`pagePick()`** (page ticks, `#pageSum`, `#myClassPages`, `#btnPrint` enabling, print after lock) | 1257–1296 | |
| `reportOptionSummary`, `showReportPages`, `reportOptionChanged`, `closeReportOptions`, `#btnReportOptions` / `#pgDone` / `#oShowLessonsChk` / dialog `cancel` listeners | 1297–1359 | The Report Options dialog. |
| `configureReportControls(def)` | 1361–1382 | |
| `renderReportCore()` | 1383–1401 | Rebuilds `#rSel` when the bundles change (the Options tab path, `bundleKey` at 1388), then `renderBundle` or `def.render`. |
| `locationReportFilters`, `App.locationViews.reports` | 1402–1445 | Location codes; keeps every selected filter. |
| *(date-box defaults: `typed`, `typedMonthDay`, `finishDateBox`, `focusAfter`, three `document` capture listeners)* | 1446–1482 | **Not report code. Stays in `app.js`.** |
| `App.reportOptions` | 1483–1495 | |
| `closeCoverPacket`, `App.closeCoverPacket`, `App.isCoverPacketOpen`, `App.hasCoverPacket`, `App.openCoverPacket`, `#btnCoverPacket` and `#coverPicker` listeners | 1496–1564 | `closeCoverPacket` is called bare from `showTab` (483). |
| `closeClassPrint`, `App.closeClassPrint`, `App.openClassPrint`, `App.showReport` | 1565–1592 | |
| `#oRoomSel`, `#oGroupSel`, `#rSel`, option-picker and `#rSubs` listeners | 1593–1608 | |
| *(`.optsubs button[data-optsub]` document click)* | 1609 | **Options sub-tabs, not reports. Stays.** |
| `syncQ`, `#qWrap` listener | 1610–1611 | |
| `#sQuarter` input listener | 1612 | Calls `setQuarter` and `renderRoster` (`app.js` only). |
| *(`#fQuarter` change: the Roster tab's quarter picker)* | 1614 | **Stays.** Calls `syncQ()` (moves). |
| *(`applyClub(); App.clubChanged = applyClub;`)* | 1615 | **Stays.** |
| `#sClub` input and change listeners | 1617–1618 | Call `setClubTitle` and `autoClub` (`app.js` only). |
| `lockQ`, `#btnPrint` listener, `#lockAsk` listener | 1619–1645 | Calls bare `touch()` and `refresh()` at 1642. |
| *(`blankDates`, `beforeprint` / `afterprint`)* | 2453–2457 | Generic for all date boxes. **Stays.** |
| **Binders dialog**: `BINDER_*_PARTS`, `binderItems`, `partsOfBundle`, `fixedBundle`, `#btnBinders` listener, `#bindGo` | 2458–2523 | Writes `binderSel`, `bundleKey`, `rsub`, calls `fillReportSel`, `applySub`, `renderReport`, and `App.showTab('reports')` (the wrapped one, see (e)). |

### What the region reads from `app.js` (not from `App`)

| Name | Defined | How the controller gets it |
|---|---|---|
| `master` (reassigned by `setMaster`, 210) | 35 | `App.master` getter (57). Read at call time, never cached. |
| `calendar` (reassigned at 1918, 2053, 2277, 2289, 2352) | 36 | `App.calendar` getter (57). Never cached. |
| `rotation` (reassigned at 2290) | 36 | `App.rotation` getter (57). |
| `settings` (one object, mutated, never reassigned) | 15 | `App.settings` getter (57). |
| `locationReportQuarter` (written by `setQuarter` 52 and `App.loadData` 2285 as well as the region) | 41 | New getter/setter on the host object (below). The variable stays in `app.js`. |
| `today` | 12 | `App.today` is the same function (shorthand at 63). Captured once at controller load (see (e)). |
| `esc`, `$`, `X` | 10–11, 9 | `App.esc`, own `$`, `Model.X`, as in `app-options.js` line 5. |
| `showTab` (bare, at 1538, 1590 and inside `App.showReport` 1592) | 477 | `App.showTab` captured at controller load, before `app-flagpop.js:40` wraps it (see (e)). |
| `touch`, `refresh` (bare, at 1642) | 211, 223 | `App.touch()`, `App.refresh()` (63): thin wrappers of the same functions. |
| `setQuarter` (1612), `renderRoster` (1612), `setClubTitle`, `autoClub` (1617–1618) | 52, 811, 30, 20 | Not on `App` today. Exposed on the host object. |

`App` properties the region already uses (unchanged): `season`, `today`, `coverContext` (`app-season.js:1625`), `myClass`, `drawMyClassBar`, `syncMyClassRoom`, `tonightStrip`, `resolveDraft`, `sheets` (`app-season.js:1239`), `nextNight`, `quarterOf`, `openAwardSlides`, `ask`, `tab`, `showTab` (bindGo), `drawStats`. Globals: `Reports`, `Model`, `Calendar`, `Teams`, `TeamPlan`.

### What `app.js` keeps calling in the region

| Caller | Line | Calls |
|---|---|---|
| `refresh()` | 229 | `renderReport` when `#tab-reports` is visible. Also runs once at the end of `app.js` load (2451), when the tab is hidden. |
| `#warnLink` click | 331 | `sel.value = 'pcChanges'; showTab('reports');` (bare `sel`). |
| `showTab()` | 482–483, 494 | `App.closeClassPrint?.(false)`, bare `closeCoverPacket('hide')`, `renderReport()`. |
| `#fQuarter` change | 1614 | `syncQ()`. |
| `renderCalendar()` | 1893 | `renderReport()`. |
| Calendar edits | 2000, 2201, 2218, 2229, 2243, 2277, 2352 | `renderReport()`. |
| `App.loadData` | 2292 | `coverPacket` truthiness (not `coverIsCurrent`). |

### The registry and the context

`dev/app/reports.js` holds `LIST` (402), `DEFAULT_BUNDLES` (421), `runBundle(ctx, bundle, quarter, format)` (457–465) and the API (485, `Reports` global). `dev/app/reports-season.js` adds the season reports with `R.LIST.push` (342); `app-stats.js:139` pushes `statistics`. The context object the controller builds is `{ master, settings, calendar, rotation, season, today, progressSheet, opts }`: once for a single report (`renderReportCore`, 1396) and once for bundles (`bundleContext`, 1111–1112). Neither file changes in N84.

### Script load order and the minifier

`dev/app/index.html` 840–893 lists the scripts. `app.js` is at 868, `app-ask.js` at 869, `app-stats.js` 876, `app-flagpop.js` 882. `versions.test.js` checks that every script registers its own name and an x.y.z version on line 1 (14–25), that the page loads exactly the scripts that exist (26–30), and a list of "loaded after" pairs (31–33). `docs-in-step.test.js` (20–25) checks that the README sentence "Script load order matters…" (README line 401) lists the same order. `dev/tools/minify.js` keeps line 1 as written and does not rename top-level names. `make-deploy.sh` 542 minifies every `dev/app/*.js`, and the service worker shell list is built from the files present (647), so a new file needs no deploy-script entry. The playtest version-suffix list (`make-deploy.sh` 531) names files that carry PLAYTEST markers. The report region has none, so the new file is not added there.

### Tests that read `app.js` source text

- `backlog-open-items.test.js` line 23 reads `app.js`. Checks **B3-source** (66–69) and **B3-source-pagepick** (70–73) slice it at `$('bindGo').onclick`, `function renderReport()` (1,200-character window must contain `pagePick()`), and `function renderBundle` … `function setPageStyle` (must contain `setPageStyle()`). Moving the code breaks these checks unless the path changes. See D1.
- `wording.test.js` line 12: negative checks on `app.js` text. They still pass after the move, but no longer cover the moved code. Line 15 checks Roster code that stays.
- `nodate-reads.test.js`, `dead-code.test.js`: scan every script. The region has no matching reads, and the new file adds none.
- `playtest-channel.test.js` and `save-outcome.test.js` run `app.js` alone in a `vm` with stubbed `Reports`. Today `app.js` calls `Reports.DEFAULT_BUNDLES()` and `fillReportSel()` at load. `playtest-channel` passes because its stub was given `DEFAULT_BUNDLES` (handoff, "T4 channel test fix"). `save-outcome` **fails at baseline** (5 of 5, `Reports.DEFAULT_BUNDLES is not a function`). After the move `app.js` no longer touches `Reports` at load, so save-outcome is expected to pass without being edited.

### Baseline (Node, run 2026-11-27 in this worktree)

versions 5/0, backlog-open-items 7/0/0 open, nodate-reads 8/0, dead-code 7/0, wording 4/0, bundles 8/0, cover-packet 11/0, coaches-binder 4/0, print-b7 5/0, print-b9-items 10/0, print-no-explanations 6/0, playtest-channel 11/0. **Already failing:** docs-in-step 5/2 (README test list misses 7 test files; README script order misses `save-receipt`), save-outcome 0/5 (stub, above). Browser tests were not run here.

## (b) The new controller

- **File:** `dev/app/app-reports.js` (D2). The `app-<area>.js` prefix marks a UI controller (`app-stats.js`, `app-options.js`), and the name does not clash with `reports.js` or `reports-season.js`.
- **Line 1:** `(this.AwanaVersions = this.AwanaVersions || {})['app-reports.js'] = '1.0.0';`, then one comment line, then `(function () {` … `})();`. Nothing at top level, so the minifier's kept top-level names add no new globals. Inside: `const App = window.App, esc = App.esc, $ = id => document.getElementById(id); const { X } = Model;`, plus the two load-time captures in (e).
- **Load order:** directly after `app.js` and before `app-ask.js` in `index.html` (new line 869). It needs `App`, `App.reportHost`, `Reports`, `Model`, `Calendar`, `Teams` and `TeamPlan` at load. It must run before `app-stats.js`, so that `App.fillReportSel` exists when line 144 calls it, and before `app-flagpop.js`, so that it captures the unwrapped `App.showTab`. The region now runs after `app.js`'s own trailing code (`splashDone(); refresh();` at 2450–2451). That is safe: `#tab-reports` starts `hidden` (index.html 242), so the load-time `refresh()` never draws a report today.
- **Attaches (existing names, same behaviour):** `App.fillReportSel`, `App.setPageStyle`, `App.locationViews.reports`, `App.reportOptions`, `App.closeCoverPacket`, `App.isCoverPacketOpen`, `App.hasCoverPacket`, `App.openCoverPacket`, `App.closeClassPrint`, `App.openClassPrint`, `App.showReport`, and it writes `App.drawStats`.
- **Attaches (new, internal, for `app.js` only):** `App.reportCtl = { render: renderReport, syncQuarter: syncQ, coverKept: () => !!coverPacket }`.
- **Reads (new, defined in `app.js`):** `App.reportHost = { setQuarter, setClubTitle, autoClub, renderRoster, get locationQuarter() { return locationReportQuarter; }, set locationQuarter(v) { locationReportQuarter = v; } }`. Defined in `app.js` right after `App.loadData` (or anywhere before the end of the IIFE). The controller never reaches `app.js` closures any other way.

## (c) Entry points: what stays, what moves

**Moves to `app-reports.js`:** all of the region in (a) except the four "Stays" rows (date-box defaults 1446–1482, `.optsubs` click 1609, `#fQuarter` 1614, `applyClub` 1615) and `blankDates` 2453–2457. That covers `renderReport`, `renderBigReport`, `renderReportCore`, `renderBundle`, `renderCover`, `setPageStyle`, `pagePick`, the toolbar and Report Options dialog, the location view, the cover packet, class print, the print and lock path, and the Binders dialog. Every `App.*` name in (b) is assigned there under the same name.

**Stays in `app.js`, rewired:**

| Line | Today | After |
|---|---|---|
| 229 | `['reports', renderReport]` | `['reports', () => App.reportCtl?.render()]` |
| 331 | `sel.value = 'pcChanges'; showTab('reports');` | `App.showReport('pcChanges');` (the same two statements, run by the controller with the unwrapped `showTab`) |
| 483 | `closeCoverPacket('hide');` | `App.closeCoverPacket?.('hide');` |
| 494, 1893, 2000, 2201, 2218, 2229, 2243, 2277, 2352 | `renderReport()` | a local `const renderReport = () => App.reportCtl?.render();` near 979, so these lines do not change. Written as a `const`, **not** `function renderReport()`, so the B3 source check cannot find a stub (see (e)). |
| 1614 | `syncQ();` | `App.reportCtl?.syncQuarter();` |
| 2292 | `opts?.refresh && coverPacket` | `opts?.refresh && App.reportCtl?.coverKept()` |
| 41, 52, 2285 | `locationReportQuarter` | unchanged (the variable stays; the controller uses `App.reportHost.locationQuarter`) |

Everything outside `app.js` already goes through `App` (`app-season.js` 30, 117, 478, 488, 917–919, 1487–1488; `app-todo.js` 259, 266, 282; `app-stats.js` 136, 144; `app-tools.js` 165) and does not change.

## (d) Step order

`renderReport` and `renderBundle` cannot move in separate steps across files. They share about twenty `let` variables (`binderSel`, `bundleQ`, `bundleKey`, `rsub`, `classPrint`, `coverPacket`, `coverDraw`, `drawingBig`, `printAfterLock`, `psAll`, `psAuto`, `lockQ` and others), and the Binders dialog writes three of them. Splitting them would need temporary cross-file setters. Instead, step 2 makes the region independent of `app.js` while it is still in `app.js`, which is fully testable. Step 4 is then a verbatim cut and paste.

0. **Precondition.** The uncommitted N85/N87 and integration work in this worktree is committed by Mike first (backlog-finish plan: "N85 + N87 committed ─> N84"). Record baseline results (above, plus the browser list in (g) run in a normal terminal).
1. **Host object (app.js only).** Add `App.reportHost` (b). Nothing uses it yet. Test: versions, playtest-channel, one browser smoke test (`reports-subtabs-browser`).
2. **Seam in place (app.js only).** Inside the region only:
   - replace `master`, `calendar`, `rotation`, `settings` with `App.master`, `App.calendar`, `App.rotation`, `App.settings`, including the object shorthands `{ master, settings, calendar, rotation, … }` at 999, 1111, 1176, 1234 and 1396, which become `master: App.master` and so on;
   - replace `locationReportQuarter` with `App.reportHost.locationQuarter`; `setQuarter`, `renderRoster`, `setClubTitle`, `autoClub` with `App.reportHost.*`; bare `touch()` and `refresh()` at 1642 with `App.touch()` and `App.refresh()`;
   - add the region-top aliases the controller will have (`const reportToday = App.today, reportShowTab = App.showTab;`, see (e)) and use them where the region calls bare `today()` (1136) and bare `showTab` (1538, 1590, 1592). Leave every `App.today()` and `App.showTab(...)` as written;
   - assign `App.reportCtl`, and rewire the `app.js` callers listed in (c).

   Test: all Node tests in (g), then the browser report and print set. This is the real checkpoint: behaviour must already be identical here.
3. **File shell.** Create `app-reports.js` with only line 1, the comment and an empty IIFE. Add `<script src="app-reports.js"></script>` after `app.js` in `index.html`. Add `app-reports` after `app` in the README line 401 sentence (D6). Add the load-order pairs (D3). Test: versions, docs-in-step (no new failure beyond baseline, or fixed per D6).
4. **Move.** Cut lines 979–1445, 1483–1608, 1610–1612 and 1617–1645, and the Binders dialog 2458–2523, into the controller IIFE in their original order. Keep the 2-space indentation and the text byte for byte, so `};\n  });` still ends `bindGo` and `renderBundle` still comes before `setPageStyle`. Leave behind the four "Stays" blocks, the `renderReport` const alias, and `blankDates`. Test:
   - the scope scan (g.1) on both files;
   - `node dev/tools/minify.js dev/app/app-reports.js <scratchpad>/app-reports.min.js && node --check <scratchpad>/app-reports.min.js` (output to the scratchpad only, never `deploy/`), and the same for `app.js`;
   - all Node tests, then the browser set.
5. **B3 source path (D1).** Only if Mike approves: change `backlog-open-items.test.js` line 23 so `app` is the controller text followed by `app.js` text. All the assertions stay byte for byte. Test: backlog-open-items 7/0/0 open.
6. **Version lines.** Bump `app.js` (`1.77.18` to the next patch). `app-reports.js` stays `1.0.0`. Bump `index.html` `app-version` per the release rule (D4). Add a CHANGELOG line under `1.51.22 (unreleased)`: "Internal: the Reports tab's drawing and printing code moved from `app.js` to `app-reports.js`; nothing on screen changed (N84)."
7. **Docs and backlog.** Tick N84 in BACKLOG.md with a Stage line. Update the backlog-finish plan D5 row and the sequence line to "in 1.51.22 (Mike, 2026-11-27)". Run `node dev/tools/check-docs-for-names.js` before any push. Ask Mike before the full sweep (`sh dev/tools/run-tests.sh`), and run it only before the commit.

## (e) Risks

1. **The pagePick refresh (renderBigReport).** The 2026-11-27 regression: N87 pushed `pagePick()` beyond B3's 1,200-character window, and the fix put the deferred draw into `renderBigReport` (handoff, "B3 source check and live candidate"). In the move, `renderReport` (1178–1199) must keep `renderReportCore(); pagePick();` as its last line and stay under 1,200 characters from `function renderReport()`. `renderBigReport` must keep `renderReportCore(); pagePick();` inside the `try`, with the `finally` that closes `#busy`. Checks: B3-source and B3-source-pagepick; `progress-class-popup-browser` (N4-12, a throw closes the pop-up); `cover-packet-browser` ("a busy draw disables Print until its list matches the current packet"). Do not reformat these lines.
2. **The Binders and Options path.** `#btnBinders` sits in the Report Options dialog. `bindGo` sets `binderSel`, clears `bundleKey`, calls `App.showTab('reports')` (the flagpop-wrapped one, on purpose), `fillReportSel()`, sets `sel.value = 'bundle:picked'`, `rsub = 'binders'`, `applySub()`, then `renderReport()`. Bundles edited on the Options tab reach Reports only through the `bundleKey` comparison in `renderReportCore` (1388). The whole dialog moves in the same step as that state. Checks: `binders-dialog-browser`, `binders-paper-browser`, `bundles-browser`, `bundles-club-night-browser`, `coaches-notes-browser`, Node `bundles`, `coaches-binder`.
3. **Print page setup.** `setPageStyle` (1153–1158) owns `<style id="pageStyle">` and is called from `renderBundle`, `renderCover`, `renderReportCore`, `pagePick` and `closeReportOptions`. `invokePrint` calls `window.print()`. `beforeprint`/`afterprint` (`blankDates`) stay in `app.js`, so their registration order is unchanged. Checks: `print-layout`, `print-clean`, `print-rows`, `print-pdf-n1`, `print-blank-dates`, `punch-margin`, `progress-pdf`, `progress-onepage`, `attendance-landscape`.
4. **The minifier.** Line 1 must be the exact version registration (`minify.js` exits 3 otherwise). No top-level `const`/`function`: everything sits inside the IIFE, so nothing leaks as a global and nothing depends on a mangled name. The only cross-file names are `App.*` properties, which are never mangled. The controller uses only syntax `app.js` already uses (`?.`, `||=`, spread).
5. **Missed closure reference.** A name left bare after the cut (`master`, `calendar`, `sel`, `showTab`) becomes an undeclared global, which is a `ReferenceError` only when that line runs. The scope scan (g.1) catches this before any browser test.
6. **Captured `today` and `showTab`.** Today the region calls the `app.js` closures `today()` and `showTab()` in some places and `App.today()` and `App.showTab()` in others. Tests replace `App.today` (for example `bundles-club-night-browser`), and `app-flagpop.js:40` wraps `App.showTab`. The controller captures `App.today` and `App.showTab` once at load (it loads before `app-flagpop.js` and before any test runs), uses the captured ones exactly where the region used bare names, and uses `App.*` where it already did. Unifying them would be a behaviour change and is out of scope (D5).
7. **Listener order.** Moved listeners now register after the rest of `app.js` instead of in the middle of it. Only shared targets matter. `document` click (1609 stays; 1652 `data-stalecal`) and the `document` capture listeners for date boxes (1473–1482, 1818–1822) all stay in `app.js`, so their order is unchanged. `#sQuarter`, `#sClub`, `#rSel`, `#btnPrint`, `#lockAsk`, `#qWrap`, `#oRoomSel` and `#oGroupSel` get listeners only from the region and from later files (`app-options.js` 293 and 297 dispatch events and register nothing on them). The relative order is unchanged.
8. **vm tests.** `playtest-channel` and `save-outcome` load `app.js` alone. Every rewired call is optional-chained (`App.reportCtl?.…`, `App.closeCoverPacket?.`, `App.showReport` only on a click), so `app.js` alone neither throws nor draws.

## (f) Acceptance criteria

1. `dev/app/app-reports.js` exists. Line 1 registers `'app-reports.js'` with an x.y.z version, and the rest is a single IIFE with no top-level declarations.
2. `index.html` loads `app-reports.js` exactly once, directly after `app.js`. `versions.test.js` passes, including the new pairs if D3 is approved.
3. `app.js` contains none of `function renderReport(`, `function renderBundle(`, `function renderBigReport(`, `function pagePick(`, `function setPageStyle(`, `function renderReportCore(`, `$('bindGo')`, or bare references to `sel`, `coverPacket` or `closeCoverPacket`.
4. The scope scan reports no undeclared globals in `app-reports.js` beyond the allow-list in (g.1), and no `app.js` global introduced by the move.
5. Every `App` entry point listed in (b) exists after page load with the same name and the same arguments.
6. No ID, class, `data-*` attribute, button text, option value or report ID changes. `git diff` on `index.html` shows only the new `<script>` line and the version meta, and `style.css` is unchanged.
7. Every Node test in (g) gives at least its baseline result: backlog-open-items 7/0/0 (after D1), bundles 8/0, cover-packet 11/0, coaches-binder 4/0, print-b7 5/0, print-b9-items 10/0, print-no-explanations 6/0, wording 4/0, nodate-reads 8/0, dead-code 7/0, playtest-channel 11/0. save-outcome is expected to go from 0/5 to 5/0. docs-in-step has no new failure.
8. Every browser test in (g) passes, unedited, with the same counts as its baseline run.
9. Selected filters survive as before: a location code for a report with group, class, order, books, blanks, noBook, lessons and quarter reopens with the same values (`App.locationViews.reports`), and the chosen bundle quarter and class print quarter are kept across redraws.
10. Both minified files pass `node --check` (output in the scratchpad only).
11. `deploy/` is unchanged by N84.

## (g) Test plan

Run from `dev/app` in the worktree unless noted.

**g.1 Scope scan (scratch command, not tracked):**

```
node -e "const t=require('../../node_modules/terser'),fs=require('fs');for(const f of process.argv.slice(1)){const r=t.minify_sync(fs.readFileSync(f,'utf8'),{compress:false,mangle:false,output:{ast:true,code:false}});r.ast.figure_out_scope();console.log(f+': '+[...r.ast.globals.keys()].sort().join(' '))}" app-reports.js app.js
```

Allow-list for `app-reports.js` (`App` is declared inside the IIFE, so it is not listed): browser and JS globals (`window`, `document`, `Event`, `Option`, `Set`, `Map`, `Object`, `Array`, `String`, `Number`, `Math`, `JSON`, `Date`, `parseInt`, `performance`, `requestAnimationFrame`, `setTimeout`, `undefined`) plus `Reports`, `Model`, `Calendar`, `Teams`, `TeamPlan`. Compare the `app.js` list before and after the move: the after list must be the same set or smaller.

**g.2 Node (any terminal):**

```
node test/versions.test.js
node test/docs-in-step.test.js
node test/backlog-open-items.test.js
node test/bundles.test.js
node test/cover-packet.test.js
node test/coaches-binder.test.js
node test/print-b7.test.js
node test/print-b9-items.test.js
node test/print-no-explanations.test.js
node test/attendance-fill-print.test.js
node test/teams-report-order.test.js
node test/wording.test.js
node test/nodate-reads.test.js
node test/dead-code.test.js
node test/playtest-channel.test.js
node test/save-outcome.test.js
```

or `sh dev/tools/run-tests.sh --node-only` from the worktree root. `reports-season.test.js` needs real files: run it only with no arguments, where it prints SKIP. Never point it at real data.

**g.3 Browser (needs a normal terminal with Playwright: `NODE_PATH=<dir with playwright> node test/<file>`):**

- Core path: `reports-subtabs-browser`, `reports-new-browser`, `reports-cleanup-browser`, `field-reports-browser`, `quarter-browser`, `club-title.test.js`
- Big draw and page choice: `progress-class-popup-browser`, `cover-packet-browser`, `tonight-class-browser`
- Binders and Options: `binders-dialog-browser`, `binders-paper-browser`, `bundles-browser`, `bundles-club-night-browser`, `coaches-notes-browser`
- Print: `print-layout-browser`, `print-clean-browser`, `print-rows-browser`, `print-pdf-n1-browser`, `print-blank-dates-browser`, `punch-margin-browser`, `progress-pdf-browser`, `progress-onepage-browser`, `progress-sheet-n56-browser`, `attendance-landscape-browser`
- General: `a11y-browser`, `hidden-attr-browser`

A shortcut is `sh dev/tools/run-tests.sh --changed` from the worktree root, in a normal terminal. Run the full sweep (`sh dev/tools/run-tests.sh`) only before the commit, and only after asking Mike.

## (h) Decisions for Mike

- **D1 [Mike] The B3 source check.** `backlog-open-items.test.js` reads only `app.js`, so "every report and print test passes unchanged" cannot hold literally once the code moves. **Recommended:** a one-line change to line 23 so it reads `app-reports.js` then `app.js`, with every assertion byte for byte the same. The alternative, leaving `bindGo`, `renderReport`, `renderBundle` and `setPageStyle` in `app.js`, defeats N84.
- **D2 [Mike] File name.** **Recommended:** `app-reports.js`. Alternatives: `app-report.js`, `report-controller.js`.
- **D3 [Mike] Load-order guard pairs in `versions.test.js`.** An additive change (not a report or print test). **Recommended:** add `['app-reports.js', 'app.js']`, `['app-stats.js', 'app-reports.js']` and `['app-flagpop.js', 'app-reports.js']`.
- **D4 [Mike] Release number.** **Recommended:** ship inside 1.51.22 under the existing unreleased heading, with the `index.html` `app-version` letter bumped as the release rule requires at build time. No separate release.
- **D5 [Mike] Captured `today`/`showTab`.** **Recommended:** keep today's mixed behaviour exactly (no user-visible change) and open a small follow-up item to decide later whether the report code should always use `App.today`/`App.showTab`.
- **D6 [Mike] Baseline docs-in-step failures.** The README script-order sentence already misses `save-receipt`, and the README test list misses 7 tests. N84 must edit that sentence anyway. **Recommended:** add both `save-receipt` and `app-reports` to the sentence in step 3, so that check passes, and leave the test-list gap to the item that owns those tests.
- **D7 [Mike] Precondition.** **Recommended:** start N84 only after the current uncommitted worktree changes are committed, then re-check the line numbers in this plan against that commit.

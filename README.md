# AWANA database ("Gonkulator")

The roster, attendance, games, awards, progress and print reports for the club, as one browser app plus one data file. The app runs in the browser tab with no server of its own; the data file goes only where you save it: this computer, or your own Google Drive when saving there is turned on. What changed in each version is in `CHANGELOG.md`.

## Folder layout

- `dev/` is the working directory: the app (`dev/app/`), the tools (`dev/tools/`), the tests (`dev/app/test/`), the current data file and the current Planning Center export. This is where we edit and test.
- **Statistics** tab (`stats.js`, `app-stats.js`): three buttons show one group at a time (`aria-pressed`, local to `app-stats.js`; the choice survives a redraw and keeps keyboard focus; one row on a phone). **Attendance**: the whole club, attendance by class, most nights present (children and adults), Participation and Extra by class. **Progress, awards and pace**: *Section pace by class*, *Sparks pace* (awards earned per night attended), then most awards and points leaders; pace, awards and progress are one group on purpose, because finished sections lead to awards and both are counted per night attended. **Color teams**: team points. Adults are marked on the Attendance tab under *Volunteers*. **Dark mode** follows the device setting (CSS variables in `style.css`; reports stay on white paper and printing is always light) and the layout has a phone breakpoint at 760px, where the tab strip becomes a menu button (the current tab and the To do count) and the To do cards wrap instead of scrolling sideways.
- **Pace** (`pace.js`, pure; drawn by the Progress sheet, the *Pace watch list* report and Statistics; nothing is stored): how fast each Sparks and T&T child signs off sections, per night **attended** (never per calendar week). *Core* sections are the dated items that earn a book or emblem (Sparks: Flight 3:16, Rank, jewel sections 1-4; T&T: Start Zones and the emblem sections); Sparks reviews and T&T Silver/Gold are counted separately and never move pace. A section lands on the first night the child was present on or after its sign-off date, so a month signed off in one visit by a child who comes every other week is one big night. The numbers (`Pace.CFG`: `GOAL` 1, `SLOW` 0.5, `WATCH` 0.75, `WINDOW` 4 nights, `MIN_NIGHTS` 3, `QUIET` 3, `DROP` 0.6, `RISE` 1.4, `FIRST_NIGHT` 3) are first guesses to tune on real sign-off dates. A child is in at most one list: *capable, slowed*, *steadily slow*, or *needs encouragement*; a class with no sign-offs entered shows "not entered". The pace strip on the Progress sheet links to the watch list for the child's class. No pass type, score, attempts or signer is recorded (several attempts a day are the room leader's call), so room-against-room pace is a reason to go and watch, never proof of a different standard. Tested by `test/pace.test.js`.
- **Phones, tablets and keyboards.** On a phone (under 760px) only the tab menu button sticks, *Recent places* scrolls away, **Download data file** is the first button in the top bar, the Progress sheet repeats *Previous child / Next child* at its foot, and Attendance repeats the "N of M present" count under the table. Touch targets are 44px under 760px and, on a touch tablet, under `(pointer: coarse) and (min-width: 761px)` (Attendance checkboxes, the Progress dates, Today buttons and pickers). On a desktop the title bar and tab strip stay on top while the page scrolls (`#stickyTop`; `app.js` keeps `--stickyh` up to date for the table headings and the Apply bar). Keyboard: every control has a visible focus ring and a name; Tab wraps inside an open dialog and Esc cancels it; the tab strip moves with the arrow keys, Home and End; `/` focuses the manual's search; `P` on an Attendance checkbox opens the child; Ctrl+Z / Ctrl+Y undo and redo outside text boxes. Screen readers: bare inputs inside table cells get a name from their column heading and row (`nameCells` in `app.js`), one-row layout tables are marked presentational, and each tab's page is a labeled region. Tested by `test/a11y-browser.test.js`, `test/no-nested-scroll-browser.test.js` and `test/mobile-audit.js`; what was checked and what was not (no real screen reader, 200% zoom, Windows high contrast, Firefox, Safari) is in `UX-REVIEW-2026-11-03.md`.
- **One bar for "changes".** The bar under the tabs (`drawDraftBar` in `app-season.js`) holds held changes (Apply / Discard) on tabs that hold them, and the count of changes Planning Center still needs (edits made here to a Planning Center field, `ov:` values; a link opens the *Changes needed in Planning Center* report): under the Apply line on those tabs, alone on any other tab. The top line shows that count only while no season is open, and "unsaved" is said once, on the Data file line. Tested by `test/pcneed-bar-browser.test.js`.
- **Options** tab (`app-options.js`): the book list, the club settings, and the settings kept in the data file (`season.config`): `teamOrder` (the order the four colors are listed in on every screen; `Season.teamOrder(season)` reads it and falls back to red, yellow, green, blue), `yearBook` (this year's book per group, `{ Cubbies, Sparks, 'T&T' }`: offered in the Handbook box of a child with no handbook and opened first on Progress for Sparks; `Season.yearBook(s, group)` checks it; `newSeason` clears it), `sparksBooks` (`'sequence'`, Awana's standard, or `'together'`, the All Together method, which is what gives Sparks a year book; carries into a new season), `placePoints`, `blueJewelWeeks`, plus the store settings and the Drive folders, which are the same settings as on the Awana store points tab and the Google Drive dialog (one change handler, `App.storeSettings`). Tested by `test/options.test.js` and `test/options-browser.test.js`.
- **Color teams** (`teams.js` the solver, `teamplan.js` the year plan, `app-teamgrid.js` the grid, `app-options.js` the balancing goals; reference: `docs/reference/COLOR-TEAMS.md`): the Color team games tab's Color teams view is a year grid (Q1 to Q4 for every child, by class, group or whole club) in which each quarter is locked, ready to lock or projected. `teamplan.js` is pure logic (quarter states, locks, pins, attendance turnout, projection, minimum-change recalculation, balance notes, priorities); `app-teamgrid.js` only draws it and wires its buttons. Colors stay in `team:Q1..Q4` on each person; the plan adds only `config.teamPlan` (below). Tested by `test/teamplan.test.js` and `test/teamgrid-browser.test.js`.
- **Recent places** (`app-trail.js`): the strip under the tabs (a menu on a phone) with the last 10 places visited. A place is a tab plus its context; each tab registers `App.places[view] = { get(), set(state) }` (Attendance, Games, Awards, Progress, Person; other tabs are places by themselves). Kept in memory only (it holds children's names) and dropped when another file is opened. Tested by `test/trail-browser.test.js`.
- **(i) notes** (`info.js`, `app-info.js`): a small (i) next to a setting shows a one-line tip on hover and, clicked, the full note as a popup over the page (it never moves the page's content; one at a time; closed by a second click, the x, Esc, a click elsewhere, or a change of tab) on which option to use under what conditions. Desktop only (hidden on a phone by `style.css`). The text lives in one list, `info.js` (`NOTES`); a page puts one on with `<i class="info" data-info="area.name"></i>` (static HTML, or `Info.html('area.name')` in a string a tab builds), and `app-info.js` turns it into a button. The same list is the manual's section 5, *Which option when*, written into `index.html` between `<!-- guide:start -->` and `<!-- guide:end -->` by `node dev/tools/sync-guide.js` (`test/info.test.js` fails when the two differ, when a note is never shown, or when an (i) names a note that does not exist).
- **How it works** (the manual in `index.html`): contents with every section, every tab (in the tab-menu order: Tonight, People, Season, Admin) and every group of notes; a search box (`app-help.js`) that finds a word anywhere in the manual, notes included, lists matches under their section, and scrolls to and marks the words (the `/` key focuses it). The search index is built from the page on first use, so it cannot go stale.
- **Google Drive saving** (`drive.js`, `app-drive.js`): one club files folder for opening and saving, slide images optionally elsewhere; save style in the data file (`config.saveStyleDrive`): *one file updated in place* (default) or *dated files*, with a merge when someone else saved (`Season.merge3`: a three-way merge of what this copy changed since it opened onto the file as it is now; what is already saved is never overwritten, clashes are listed), a check of the revision list after each write for a save in the gap, and a version pinned every `config.drivePinDays` days (default 30). `lineage()` decides whether the open season may update a Drive file at all. The settings are a card on the Options tab (no pop-up: folders, saving on/off, save style, sign-out); the Save and Import buttons are each a split button with a menu and share one default (Drive while saving to Drive is on). Slides, ZIPs and CSV exports go to the second folder. See `GOOGLE-DRIVE.md`.
- **Updates and auto-save** (`app-update.js`; both settings are in the data file, `config.autoUpdate` and `config.autoSave`; nothing is kept in the browser except the open file carried across an Update now reload, below): every `minutes` (10) the page fetches its own `index.html` with a cache-busting query and compares `app-version`/`app-build`; a newer one shows the bar (Update now / Later) and the Options card. *Update now* settles drafts, **saves first** if unsaved (`App.saveNow()`, the Save button's path; resolves when a Drive save finished), puts the session in `sessionStorage` (`awana-handoff`: season JSON, tab, test files, Drive lineage via `App.driveHandoff`), and `location.replace`s to `?updated=<version>`; on load it restores, removes the key at once, and if restoring fails downloads the carried copy as `awana-session-recovered-*.json`. `make-deploy.sh` stamps the published `index.html` with `?v=<version>` on every script and style so the reload fetches new code. Auto-save (`App.autosave`) calls `App.saveNow({ auto: true })` on a timer, only when dirty, never prompting. Tests: `test/update-autosave-browser.test.js`, `test/deploy-stamp.test.js`.
- **Awana store points** tab (`store.js`, `app-store.js`): year-end store points per child from weighted earnings (attendance, handbook, participation, extra, game place and spirit points, awards, sections), kept between a minimum and maximum (default 15 and 200) by one of three methods, shown so far and projected to the end of the year, with each earning's share and the spread by program. Settings are saved in the data file (`config.store`).
- **Google Drive** is optional and off until `dev/app/drive-config.js` is filled in; see `docs/reference/GOOGLE-DRIVE.md`. **Try it out** on the opening screen loads the invented club from `app/try/` (its data file says `"fake": true`, and `Season.freshenFake` moves every date forward by whole weeks so its newest club night is the latest one on or before today: the demo never goes stale; nothing else opens a file that way) (copied from `dev/test-data/` by `make-deploy.sh`, TEST files only); *Try an import* in the red banner then imports the 15 invented registrations.
- `dev/test-data/` holds the **anonymized test set**: a copy of the real data file and export with every name, phone number, email, address, registration ID and birthdate replaced and the medical text made generic (`awana-2026-27-TEST-….json` and `20261028 -- demo-club-2026-27 TEST.csv`), and `20261103 -- demo-club-2026-27 TEST.csv`, the anonymized export plus 15 invented registrations covering the corner cases of an import. `ANONYMIZATION.md` says what was replaced, how birthdates (moved two to eight weeks, same age) and medical notes (generic invented ones) were handled, and what was not changed (grades, classes); `TEST-CASES.md` says what each of the 15 rows tests and what the To do page and file check must show. The demo data file also carries a small color team plan (projected Q3 and Q4, a few hand-set Q3 colors), added by `dev/tools/demo-plan.js` (`node dev/tools/demo-plan.js <demo data file>`; it refuses a file that is not flagged fake, and `make-test-data.js` runs it). Rebuild with `node dev/tools/make-test-data.js <data.json> <export.csv> dev/test-data`, then `node dev/tools/make-test-export.js "<anonymized export>" dev/test-data`; the output is identical each time. The TEST in the names puts the app in test mode (see *Test files* below). Nothing in this folder is real, and `test/anonymized-data.test.js` and `test/import-test-file.test.js` pin that.
- `deploy/` is the only folder deployed from. Pushing `deploy/` to `main` publishes it through GitHub Pages (`.github/workflows/pages.yml`), at https://burnclouds.github.io/awana-directors-tool/. Nothing is copied to Nextcloud; the old `static.burnclouds.net` pages only redirect there. Code only (`.js`, `.html`, `.css`), no data, no tests. Refresh it from `dev/` on `main` (the only working branch): `sh make-deploy.sh live` writes the live site's files to `deploy/app/`, and `sh make-deploy.sh playtest` writes the playtest site's files to `deploy/playtest/`. Both sites are published from `main`, so both build outputs are committed there. The builder stops (before touching `deploy/`) if any other kind of file turns up, if a sample-club file is not marked TEST and `"fake": true`, if a changed script's version was not bumped, or if anything shipped changed while `app-version` and `app-build` did not (phones cache per release, so they would keep the old files).
- The old migration inputs (the CSVs and season JSON the data file was built from, plus the Oct 14 export) and the old Google Sheets exports and PDFs are no longer in this repository: they hold real children's data and were moved out with it, into a private folder outside the repo. Nothing here is read by the app. Never create a folder named `archive/` (`.gitignore` ignores every folder with that name).
- `docs/README.md` is the map of everything else: references, design specs, reviews, research, and the retired notes. `docs/retired/old-google-sheets/SUMMARY.md` says what replaced each tab of the old Google Sheets.
- `CHANGELOG.md` is what changed in each app version. `docs/retired/UX-REVIEW-2026-11-03.md` records the phone, tablet, keyboard and screen-reader review (what was checked, what was changed and why, what was never verified). `docs/retired/` also holds the older code review, the 11-05 mobile feedback and the full backlog as it stood on 2026-11-14. `docs/superpowers/specs/` and `docs/superpowers/plans/` hold design documents and build plans (the Color teams rework is designed there).
- **Git.** `database/` is a git repository. Its public remote is `origin` = `github.com/burnclouds/awana-directors-tool`; only the `public` branch (a single snapshot, pushed as `main`) goes there. `main` is the only working branch now: the old `playtest` branch was retired on 2026-12-04 once its work was in `main`. The private history is on the local branch `private` (it was `main`) and is never pushed; neither is `public-old-do-not-push`, the old history that once exposed real names. `git push` of any branch other than `public` to `origin main` is a mistake: see "Changing and deploying". `.gitignore` keeps every kind of data file out (`*.csv`, `*.json`, `*.txt`, `*.xlsx`, `*.pdf`, images, `archive/`, `drive-download-*/`, `dev/*.csv|json|txt`), except `package.json` and `package-lock.json`; `node_modules/` and `.superpowers/` (brainstorming mock-ups) are ignored too. Exceptions (narrow, in `.gitignore`, pinned by `test/gitignore.test.js`): the app manifests and icons, plus the demo manifests and invented TEST fixtures for live and playtest. The source fixtures live in `dev/test-data/`, and the deploy copies live in `deploy/app/try/` and `deploy/playtest/app/try/`. `deploy/` (the built app, code only) **is** tracked, so a deploy is committed with the code. Real children's data must never be committed or pushed; a fresh checkout has no data, so the tests that take real-file arguments (see Tests) need your local files.

## The data file

The club's data is saved as a JSON file. It holds children's names and medical details, so keep it private.

- **Download data file.** With **A new dated file** selected, each save downloads a separate `awana-<year>-<yyyymmdd-hhmmss>.json` file. Keep older downloads as backups and always open the newest. With **One file** (the default), browsers that support Save As let you choose the file to keep updating, and earlier versions are not kept. Other browsers download a copy using the data file's name. For backups, switch to **A new dated file**.
- **Google Drive, one file (the default).** Reopen the same Drive file. Saves update it in place. Drive keeps recent versions for about 30 days, and the app pins one version every 30 days by default (`drivePinDays`), so older ones stay reachable. The first Drive save of a new season or a file opened from this computer creates the Drive file.
- **Google Drive, dated files.** Each save creates a separate dated file on Drive, so earlier files stay in the folder as backups.

| Section | What it holds |
|---|---|
| `roster` | Per person (by `x_ClubberID`, `RegID_First_Last`): `pc` = the full Planning Center record as of the last import; `v` = what we own: `x_Active`, `x_InactiveBy` (`import` when an import made the person inactive; anyone else who is inactive was marked by hand and stays inactive when Planning Center still lists them), `x_NoPhotos`, `x_Notes`, `team:Q1`..`team:Q4`, `x_Uni_*` uniform tracking, `ov:<column>` pending Planning Center changes. `pcAsOf`/`pcSource` say which export it came from. |
| `roster.pcExport` | The kept Planning Center export (version 6): when it was imported, a hash (so the same file twice does nothing), its header and the stored column names, row and blank-row counts, which people its rows belong to (`ids`), and the rows that belong to nobody (`loose`). Everything the export said is in the file, used or not; `Model.exportBack` rebuilds it. See `docs/DATA-FORMAT.md` 5.2. |
| `calendar`, `rotation` | The club calendar and the nightly rotation grid. |
| `attendance` | `[date][id] = { a, h, p, x }` present / handbook / participation / extra (1 = yes). Optional `t` = a one-night team (a visitor or fill-in; needs `a`); optional `g` = the group (Puggles, Cubbies, Sparks, T&T) the child was in when Present was ticked, so game points stay with the group of that night after a move (older nights have none and use the group today). A night counts only if it is a club night on the calendar with at least one `a` (`Season.heldNights`); an empty night is removed when its last mark is cleared. |
| `games` | `[date][group][team] = { place 1-4, spirit 0-3 }`. Per team, not per child. |
| `awards` | `[date][id] = [award, ...]` for Puggles, Cubbies, Sparks and T&T: the night each award was **announced** (told to the group). Set by *Mark all announced* on the Awards tab (held awards are skipped) or by the Announced date on the Progress record; clear that date to take an award back to "earned, not announced". Slides show what is earned and in no night here and not held. |
| `held` | Optional: `[id] = { award: 1 }` for awards **held off the slides** (the Hold box on the Awards tab and the Progress record, one flag). A held award is skipped by *Mark all announced* and stays held until released; it is cleared by nothing else. Left out of the file while empty. An app older than 1.50.28 drops it when it saves, so every copy in use should be updated before holds are relied on. |
| `flags` | Optional: `[flagId] = { kid, level, book, block, key, note, at }`, a note pinned to a place for later review (`level` is `child`, `sheet`, `block` or `box`; `book` is the Progress book code, or `common` for the sections every Sparks sheet shares; `key` is the date box such as `GJ1.2`). Set with the flags on the Progress sheet, listed on the To do tab, deleted when cleared. Left out of the file while empty; an app older than 1.50.32 drops it when it saves. |
| `given` | `[id][award] = date`: the day the award was handed to the child, set on the Progress record only (room leaders). It does not wait for the award to be announced, and clearing an announcement never touches it. If it was handed over but nobody knows the day, the date is the day the box was ticked and the award is also listed in `givenNoDate`. |
| `givenNoDate` | Optional: `[id] = [award, ...]` for awards given with **no date** (the *no date* tick on the Awards chip and the Progress record). Left out of the file while empty, so most files do not change. `Season.givenShown` is empty for these, so no screen or report shows the ticked day as a given date; the Achievement Record prints "✓ (no date)". A real date typed later replaces the mark. An app older than 1.50.4 drops the list when it saves, and the ticked day would then show as a real date. (Uniforms keep their own equivalent: `x_Uni_GivenFlag`.) |
| `adults` | `[date] = [{ n: name, a: award }]` for the Adult Memorization slide only; adults are not in the roster. |
| `teamMoves` | `[id] = [{ q, from, team }]`: a mid-quarter color change. The roster's `team:Qn` is the quarter default. |
| `handbooks` | `[id] = "HG 260916 note"`: book code, date received (yymmdd) and an optional note, in one string (the old Sheet's format). The app edits the three parts in separate boxes. |
| `progress` | `[id][book][block.item] = date` for the Achievement Record sections. A Sparks jewel earns its award on items 1-4 (earned date = the latest of them); items 5-8 are its reviews and count only toward the book's Review Emblem (all eight jewels' sections and reviews; Rank is not part of it). T&T Silver and Gold units 1-4 earn their own patches; the Extra Credit emblems stay manual. |
| `config` | Award lists per group, slide exclusions (the app has no editor for these; they are fixed in the code's defaults and an older file's values are still read), book codes (2 or 3 letters that are the key itself: `HG`, `WR`, `SS`, `HC`, `AoG` = Agents of Grace, T&T; each has a `group`, and only Sparks books get a tab on the Progress screen; matching ignores case and an older two-letter spelling that starts like exactly one book still finds it; a file with `AO` plus `spell: AoG` is moved to `AoG` when opened), Blue Jewel weeks, place points, progress templates, club day, and optional `slideNames` (award wording for the slide pictures). |
| `config.teamPlan` | Optional, left out of the file while empty: `locked` = `{ Q3: 'yyyy-mm-dd' }` (quarters locked by hand, with the day), `proj` = `{ <id>: 'RB--' }` (the color the engine projected for each quarter, R B G Y or `-`), `prio` = `{ order, off }` (the three orderable balancing goals, only when they differ from the defaults). A color in an open quarter is a **pin** when it differs from its projected mark (or when the file has no marks at all, as in every older file), so nothing already entered is ever moved. A new year or *Start new year* clears it. Older apps keep it untouched (unknown `config` keys survive). Details: `COLOR-TEAMS.md`. |
| `history` | Every change as old/new at a path, so any version can be rebuilt, compared or restored (History tab). |

**Rules the app follows**
- A child's game points are never stored. They are worked out when needed: nights present × that night's team result (in the group stamped on that night's mark, else the child's group now) × the child's team on that night. Team on a night = the one-night team, else the latest move in that quarter on or before the date, else the quarter color. A move counts from its own night to the end of the quarter.
- Planning Center is never edited here. A change to one of its fields becomes a pending change (`ov:`) that shows in reports until a later export matches it.
- People who leave Planning Center are marked inactive, not deleted, so their history stays.
- **The complete JSON format is specified in `docs/DATA-FORMAT.md`** (every section, encoded value, marker and rule, with a worked example); `test/data-format-doc.test.js` keeps it in step with the code.
- Opening a file written by an older version upgrades it in memory (version 4 replaces the old one-box-per-jewel Sparks template and renames `SS Review Emblem - Yellow` to Red); the next download writes the current format. A file from a newer version is refused. **Version 6** (R17) adds `roster.pcExport` and keeps keys the app does not know: an older copy would drop them without a trace, so it refuses a version 6 file, and **every leader's copy must be updated before opening a file saved by the new one** (an emergency downgrade is described in `docs/DATA-FORMAT.md` 4.2). **Version 5** keeps the file small: it is written without indentation, and each person's Planning Center record is a list of values in the order of `roster.pcCols` (the export column order the file already keeps) or, when that does not cover every field, `roster.pcKeys` (the field names once, not per person); in memory the record is still the usual `{ field: value }` object (`packRoster` / `unpackRoster` in `season.js`, applied only in `toJson` / `fromJson`). Version 4 and older files, with objects per person, open unchanged. An app older than 1.46.0 refuses a version 5 file with its "newer version" message. Nothing derived (totals, pace, standings) is ever stored.

**Nothing is kept in the browser.** The report title is in the data file (`config.clubTitle`); a quarter picked by hand on Reports is kept in memory for this page and lapses after 7 days, then the quarter follows the calendar (the latest club night on or before today). Older copies kept some settings in the browser; `app.js` removes those keys on load.

## Using it

The in-app **How it works** tab is the user manual (every tab, one by one, plus the weekly routine and troubleshooting). Short version: open the newest data file and, when you want updates, this week's Planning Center export together (Import…); enter the night on the Attendance, Games and Awards tabs; Person (with its Progress sheet) for one child; print from Reports (on the Awards tab's Hand out page, *Printable list by class…* is the room leaders' list of awards earned and not given; *Slide images…* on the Announce page makes the TV slides from what is earned and not yet announced, and *Mark all announced* clears them once they have been shown); Download data file when you are done.

Tabs, in four groups (the same order on the desktop strip; on a phone each group is a heading in the tab menu): **Tonight** (To do, Attendance, Color team games, Awards), **People** (Roster, Person, Uniforms), **Season** (Calendar, Statistics, Awana store points, Reports), **Admin** (History, Options, How it works, Validate, Debug); a child's Progress sheet is a sub-tab of Person, and Validate and Debug show only when needed.

**Undo / Redo** step back through the session's edits (a tick, a note, a team move, a whole import) and are themselves logged in History. They keep the last 100 edits for this session only, and Ctrl+Z / Ctrl+Y work outside text boxes.

**After an import** the **To do** tab opens by itself. It shows the file check for the export (errors and warnings about the file: missing birthdates, grades that do not fit the age, unknown rooms, invalid emails, odd names, duplicates, cancelled registrations), what the import did, and what still needs doing (classes to assign, color teams, handbooks, uniforms, balances, missing details, medical notes of new people, changes to make in Planning Center). In *Group by task*, the handbook group has **Set book for all**: pick a book and press *Set* to give it to everyone listed who has no book yet (their date and note are kept; anyone who already has a book is skipped), for example every T&T child without a book set to AoG. Awards are not on this page: the Awards tab's own number counts the awards still to announce or hand out. The rules behind the checks live in `intake.js`; the list is computed by `todo.js` from the roster as it is now, so it shrinks as you fix things. Each item can be **ignored** (accepted as it is) for the session: it is hidden and not counted until the page is reloaded, and nothing is written to the data file.

**Test files:** if any file you open has TEST as a word in its name (`… TEST.csv`, `_test_`, any capitals; not "latest"), a red banner appears, every download is named with `TEST` before the date tag (`awana-2026-27-TEST-20261104-190000.json`) and the download buttons need two presses. Reload the page to clear it. This keeps the generated import test file from ever being saved over real data by accident.

**Slide images** (Awards tab) draw the Cubbies, Sparks, T&T and Adult Memorization slides as 1920×1080 PNGs from the awards earned and not yet announced (and not held), singly or as a ZIP; the night picked only titles the Adult Memorization slide. The Poppins font is embedded in `fonts.css` so the pictures look the same on any machine; there are no image assets.

## Tests

Running the suite: `sh dev/tools/run-tests.sh` runs everything, 4 tests at a time, and prints a line as each test starts and finishes, with a heartbeat every 30 seconds (what is still running, and any test over 120 seconds is marked slow). The same lines go to a progress file whose path is printed first, so `tail -f` on it from another window shows the run. Options: `--node-only` (no browser tests), `--changed` (the node tests, plus the browser tests that name a file changed since the last commit), a name filter, and `JOBS=6` to run more at once.

**Run everything:** `NODE_PATH=<dir with playwright> sh dev/tools/run-tests.sh [--node-only] [name-filter]` runs every `dev/app/test/*.test.js` four at a time and prints `ok`, `FAIL` or `SKIP` per file, then a summary; it exits non-zero only if a file failed. `--node-only` skips the browser tests (they are also skipped when `playwright` does not resolve). `roster.test.js`, `import-test-file.test.js` and `pc-import-merge.test.js` use the invented files in `dev/test-data/` when given no arguments; `browser.test.js`, `anonymized-data.test.js` and `reports-season.test.js` need real files and print `SKIP: needs real files` without them (run those by hand, below). `test/no-args.test.js` and `test/gitignore.test.js` pin both rules.

Run from `dev/app/`. The Planning Center export is `dev/20261028 -- sc-awana-club-2026-27.csv`; the migration inputs (`calendar-2026-27.csv`, `colors-2026-27.csv`, `awana-master-2026-10-29.csv`, `rotation-2026-27.csv` and the old season-only file `season-2026-27.json`) are real children's data kept in a private folder outside the repository (not in `archive/`, which does not exist). Where a line below says `<season.json>` it means that old season-only file, not a current data file; `<data.json>` is a current data file in `dev/`. Browser tests need a `playwright` module (see Tests in the conventions notes); `browser.test.js` is the end-to-end session test (what only a whole session shows: edits reach the saved file, History, Debug, Validate, Calendar, the splash and leaving the page, crafted files, the migration import), and each tab's own behavior is tested in its own file.

Run a test by filename with `sh dev/tools/run-tests.sh <name-filter>` from the repository root. To run a test directly from `dev/app/`, use `node test/<name>.test.js` and set `NODE_PATH` to the directory with Playwright for browser tests.

`dev/tools/run-tests.sh` loads `test/lib/pw-dialog-compat.js` into every test (NODE_OPTIONS): a test's `page.on('dialog', handler)` also answers the app's own dialogs (d.type(), d.message(), d.accept(value), d.dismiss(); a "choose" reports as a confirm and a typed phrase as a prompt). A test that loads `test/lib/app-dialogs.js` drives the dialogs itself and is exempt. To run one test by hand the same way: `NODE_OPTIONS="--require $PWD/test/lib/pw-dialog-compat.js" node test/<name>.test.js`.

### Special invocations

Run these commands from `dev/app/`.

```sh
node test/validate.test.js <data.json> <export.csv>
node test/pc-import-merge.test.js [<export.csv>]           # Planning Center import and merge (picks its people from the export it is given; no names in the test)
node test/roster.test.js <export.csv>
node test/teams.test.js <export.csv>
node test/import-test-file.test.js <export.csv>   # the generated test export: what the file check and the To do list must catch
node test/anonymized-data.test.js <real-data.json> <export.csv>   # the anonymized set: no real name, phone, email, ID or street left; same structure as the real files
NODE_PATH=<dir with playwright> node test/phone-attendance.test.js [screenshot-dir]   # club night at 390 x 844
NODE_PATH=<dir with playwright> node test/mobile-audit.js [screenshot-dir]   # every tab and report on a phone-size screen, light and dark: nothing may scroll sideways
AWANA_STRICT_DEPLOY=1 node test/release-consistency.test.js                   # N9 point 1: deploy/ must match dev (the Pages test job sets this)
node test/reports-season.test.js <export.csv> <calendar.csv> <season.json>
NODE_PATH=<dir with playwright> node test/browser.test.js <export.csv> <calendar.csv> <season.json> <old-master.csv>   # real Chromium, optional
```

For `test/anonymized-data.test.js`, use a current format 5 data file and the export it was opened with. The test anonymizes saved History as well and leaves out Drive folder IDs. To make a fresh set from the repository root, run `node dev/tools/make-test-data.js <real-data.json> <export.csv> <out-dir>` and review the reported words in free-text fields.

The progress record sheet test requires Playwright and `pdftotext`. The progress PDF test uses `pdftotext` for page text checks when available. See [retired migration tools and tests](dev/retired/migration/README.md) for the one-time migration commands.

### Test inventory

Regenerate from the repository root with `node dev/tools/generate-readme-inventory.js`. Pass `--check` to verify both inventories without writing.

<!-- test-inventory:start -->

- `test/a11y-browser.test.js`
- `test/absences-browser.test.js`
- `test/absences.test.js`
- `test/announce-list-browser.test.js`
- `test/announce-progress-browser.test.js`
- `test/anon-pc.test.js`
- `test/anon-phones.test.js`
- `test/anonymized-data.test.js`
- `test/anonymizer-atomic.test.js`
- `test/app-ask-browser.test.js`
- `test/app-update.test.js`
- `test/assumed-given-browser.test.js`
- `test/attend-person-browser.test.js`
- `test/attend-steps-browser.test.js`
- `test/attendance-fill-print.test.js`
- `test/attendance-followup-browser.test.js`
- `test/attendance-followup.test.js`
- `test/attendance-landscape-browser.test.js`
- `test/attendance-n8-n11-browser.test.js`
- `test/attendance-quarter-night.test.js`
- `test/attendance-volunteers-n106-browser.test.js`
- `test/award-strips-browser.test.js`
- `test/award-strips-layout-browser.test.js`
- `test/award-strips-paper.test.js`
- `test/awards-badge-browser.test.js`
- `test/awards-count-browser.test.js`
- `test/awards-ledger.test.js`
- `test/awards-lifecycle.test.js`
- `test/awards-manager-browser.test.js`
- `test/awards-recalc-browser.test.js`
- `test/backlog-html.test.js`
- `test/backlog-open-items.test.js`
- `test/batch11-browser.test.js`
- `test/batch9-browser.test.js`
- `test/binders-dialog-browser.test.js`
- `test/binders-paper-browser.test.js`
- `test/blue-hand-browser.test.js`
- `test/blue-wings.test.js`
- `test/bluejewel-earned-look-browser.test.js`
- `test/book-codes.test.js`
- `test/book-status.test.js`
- `test/book-tabs-browser.test.js`
- `test/book-todo-browser.test.js`
- `test/books-browser.test.js`
- `test/books-complete.test.js`
- `test/browser.test.js`
- `test/bug-button-browser.test.js`
- `test/bug-reports.test.js`
- `test/bundles-browser.test.js`
- `test/bundles-club-night-browser.test.js`
- `test/bundles.test.js`
- `test/calendar-correction-browser.test.js`
- `test/calendar-lessons-browser.test.js`
- `test/calendar-lessons.test.js`
- `test/calendar-maker-browser.test.js`
- `test/calendar-maker.test.js`
- `test/calendar-signoff-pace.test.js`
- `test/cancellation-summary.test.js`
- `test/ceremony-list.test.js`
- `test/changelog-html.test.js`
- `test/check-docs-for-names.test.js`
- `test/check-file.test.js`
- `test/check.test.js`
- `test/clear-nodate-browser.test.js`
- `test/club-night-rule.test.js`
- `test/club-title.test.js`
- `test/coaches-binder.test.js`
- `test/coaches-notes-browser.test.js`
- `test/coaches-notes-long-themes-browser.test.js`
- `test/coaches-notes.test.js`
- `test/coaches-teams-layout-browser.test.js`
- `test/color-teams-widths-browser.test.js`
- `test/compact-file.test.js`
- `test/contact-lists.test.js`
- `test/cover-packet-browser.test.js`
- `test/cover-packet.test.js`
- `test/cubbies-browser.test.js`
- `test/cubbies-record.test.js`
- `test/cubbies.test.js`
- `test/data-format-doc.test.js`
- `test/datamerge.test.js`
- `test/date-clear-keys-browser.test.js`
- `test/date-fixes-browser.test.js`
- `test/date-fixes.test.js`
- `test/date-overtype-browser.test.js`
- `test/date-year-default-browser.test.js`
- `test/dead-code.test.js`
- `test/debug-nodate-browser.test.js`
- `test/debug-oddballs-browser.test.js`
- `test/debug-readable-browser.test.js`
- `test/debug-scripts-browser.test.js`
- `test/debug-source-browser.test.js`
- `test/deploy-contents.test.js`
- `test/deploy-stamp.test.js`
- `test/doc-examples.test.js`
- `test/docs-in-step.test.js`
- `test/drive-autosave-browser.test.js`
- `test/drive-browser.test.js`
- `test/drive-calendar-review.test.js`
- `test/drive-errors.test.js`
- `test/drive-inplace-browser.test.js`
- `test/drive.test.js`
- `test/emergency-phone.test.js`
- `test/emergency-widths-browser.test.js`
- `test/extra-sheets.test.js`
- `test/fake-data.test.js`
- `test/field-reports-browser.test.js`
- `test/flag-anything-browser.test.js`
- `test/flag-filter-browser.test.js`
- `test/flag-hide-browser.test.js`
- `test/flag-hide.test.js`
- `test/flag-marks-browser.test.js`
- `test/flag-spot-browser.test.js`
- `test/flag-spot.test.js`
- `test/flag-visibility-browser.test.js`
- `test/flagpop-browser.test.js`
- `test/flags-browser.test.js`
- `test/flags.test.js`
- `test/flagtrail.test.js`
- `test/fresh-start-browser.test.js`
- `test/games-both-browser.test.js`
- `test/general-note-edit-browser.test.js`
- `test/gitignore.test.js`
- `test/given-early-warning-browser.test.js`
- `test/given-nodate-browser.test.js`
- `test/given-nodate.test.js`
- `test/hand-out-given-browser.test.js`
- `test/handbook-clear-offer.test.js`
- `test/handbook-date-browser.test.js`
- `test/handbooks-nobook.test.js`
- `test/handoff-dir.test.js`
- `test/handout-date-browser.test.js`
- `test/handout-rule-browser.test.js`
- `test/header-browser.test.js`
- `test/held-nights-agree.test.js`
- `test/held.test.js`
- `test/hidden-attr-browser.test.js`
- `test/import-browser.test.js`
- `test/import-button-browser.test.js`
- `test/import-conflicts-browser.test.js`
- `test/import-fixes.test.js`
- `test/import-test-file.test.js`
- `test/info-browser.test.js`
- `test/info.test.js`
- `test/intake.test.js`
- `test/jewel-wing-hold.test.js`
- `test/leftovers-browser.test.js`
- `test/legacy-spellings.test.js`
- `test/location-code.test.js`
- `test/location-occurrence-subject-browser.test.js`
- `test/location-privacy-browser.test.js`
- `test/location-registry.test.js`
- `test/location-row-browser.test.js`
- `test/location-views-browser.test.js`
- `test/make-deploy-channel-2.test.js`
- `test/make-deploy-channel-3.test.js`
- `test/make-deploy-channel.test.js`
- `test/make-deploy-transaction-2.test.js`
- `test/make-deploy-transaction-3.test.js`
- `test/make-deploy-transaction-4.test.js`
- `test/make-deploy-transaction-5.test.js`
- `test/make-deploy-transaction.test.js`
- `test/make-deploy.test.js`
- `test/merge-files-browser.test.js`
- `test/merge.test.js`
- `test/mid-quarter-moves-browser.test.js`
- `test/mid-quarter-moves.test.js`
- `test/more-menu-browser.test.js`
- `test/more-tabs-browser.test.js`
- `test/new-ui-contrast-browser.test.js`
- `test/nights.test.js`
- `test/no-args.test.js`
- `test/no-book-warning.test.js`
- `test/no-date-books.test.js`
- `test/no-date-clear-browser.test.js`
- `test/no-native-dialogs.test.js`
- `test/no-nested-scroll-browser.test.js`
- `test/nodate-reads.test.js`
- `test/nodate-sheet-browser.test.js`
- `test/not-awards-browser.test.js`
- `test/not-awards.test.js`
- `test/note-linebreaks.test.js`
- `test/note-replies.test.js`
- `test/oddballs.test.js`
- `test/offline-chip-browser.test.js`
- `test/open-season-date-repair.test.js`
- `test/options-browser.test.js`
- `test/options-index-browser.test.js`
- `test/options.test.js`
- `test/pace.test.js`
- `test/pages-workflow.test.js`
- `test/past-years-browser.test.js`
- `test/past-years-given.test.js`
- `test/pc-capture-browser.test.js`
- `test/pc-capture.test.js`
- `test/pc-checkins-responses.test.js`
- `test/pc-columns.test.js`
- `test/pc-connect-browser.test.js`
- `test/pc-import-merge.test.js`
- `test/pc-registrations-responses.test.js`
- `test/pc-registrations.test.js`
- `test/pc-roster-browser.test.js`
- `test/pc-roster-links.test.js`
- `test/pcneed-bar-browser.test.js`
- `test/pending.test.js`
- `test/person-bar-browser.test.js`
- `test/person-clubbers-bluejewel-order-browser.test.js`
- `test/person-default-book-browser.test.js`
- `test/person-default-sub-browser.test.js`
- `test/person-flags-browser.test.js`
- `test/person-list-names-browser.test.js`
- `test/person-name-sticky-browser.test.js`
- `test/person-sheets-browser.test.js`
- `test/person-uuid.test.js`
- `test/person-volphone-browser.test.js`
- `test/phone-attendance.test.js`
- `test/phone-debug-empty-print-browser.test.js`
- `test/pinned-person-bar-browser.test.js`
- `test/planning-center.test.js`
- `test/playtest-channel.test.js`
- `test/playtest-strip-parse.test.js`
- `test/print-b7.test.js`
- `test/print-b9-items.test.js`
- `test/print-blank-dates-browser.test.js`
- `test/print-clean-browser.test.js`
- `test/print-layout-browser.test.js`
- `test/print-no-explanations.test.js`
- `test/print-pdf-n1-browser.test.js`
- `test/print-rows-browser.test.js`
- `test/progress-books-blank-browser.test.js`
- `test/progress-books-blank.test.js`
- `test/progress-class-popup-browser.test.js`
- `test/progress-done-shading-browser.test.js`
- `test/progress-onepage-browser.test.js`
- `test/progress-pdf-browser.test.js`
- `test/progress-record-sheet-browser.test.js`
- `test/progress-reviews-bottom-browser.test.js`
- `test/progress-reviews-browser.test.js`
- `test/progress-sheet-n56-browser.test.js`
- `test/punch-margin-browser.test.js`
- `test/quarter-browser.test.js`
- `test/quarter.test.js`
- `test/readable-copy.test.js`
- `test/received-browser.test.js`
- `test/received-nodate.test.js`
- `test/release-consistency.test.js`
- `test/replay-causes.test.js`
- `test/replay-open-browser.test.js`
- `test/replay-report.test.js`
- `test/report-options-update-browser.test.js`
- `test/reports-cleanup-browser.test.js`
- `test/reports-new-browser.test.js`
- `test/reports-season.test.js`
- `test/reports-subtabs-browser.test.js`
- `test/review-leftovers.test.js`
- `test/review-signoff-scope-browser.test.js`
- `test/reviews-before-browser.test.js`
- `test/reviews-before.test.js`
- `test/roster-color-browser.test.js`
- `test/roster-filters-browser.test.js`
- `test/roster-quarter-browser.test.js`
- `test/roster.test.js`
- `test/run-one-test-classification.test.js`
- `test/run-tests-sweep-record.test.js`
- `test/save-bar-rotation-browser.test.js`
- `test/save-button-state-browser.test.js`
- `test/save-dot-browser.test.js`
- `test/save-outcome.test.js`
- `test/save-receipt-browser.test.js`
- `test/save-receipt.test.js`
- `test/save-style-browser.test.js`
- `test/search-location-browser.test.js`
- `test/season-fixes.test.js`
- `test/season-sections.test.js`
- `test/season.test.js`
- `test/section-rules.test.js`
- `test/service-worker-browser.test.js`
- `test/sign-nodate.test.js`
- `test/signoff-review-browser.test.js`
- `test/signoff-review-gate-off-browser.test.js`
- `test/signoff-review.test.js`
- `test/slides.test.js`
- `test/splash-covered-browser.test.js`
- `test/splash-update-check-browser.test.js`
- `test/splash-update-line-browser.test.js`
- `test/standings-no-group-picker-browser.test.js`
- `test/start-tab-browser.test.js`
- `test/stats-frame.test.js`
- `test/stats-nights-browser.test.js`
- `test/stats-nights.test.js`
- `test/stats-subtabs-browser.test.js`
- `test/stats.test.js`
- `test/sticky-headers-browser.test.js`
- `test/store-browser.test.js`
- `test/store.test.js`
- `test/tab-scroll-browser.test.js`
- `test/tab-sheet-browser.test.js`
- `test/table-wrap-browser.test.js`
- `test/team-balance-browser.test.js`
- `test/team-effective.test.js`
- `test/team-history.test.js`
- `test/teamgrid-browser.test.js`
- `test/teamgrid-effective-browser.test.js`
- `test/teammoves.test.js`
- `test/teamplan-warnings.test.js`
- `test/teamplan.test.js`
- `test/teams-effective-fixes.test.js`
- `test/teams-fill-scope-browser.test.js`
- `test/teams-gaps-browser.test.js`
- `test/teams-gaps.test.js`
- `test/teams-new-year-browser.test.js`
- `test/teams-preview-browser.test.js`
- `test/teams-redraw.test.js`
- `test/teams-report-order.test.js`
- `test/teams.test.js`
- `test/test-data-only-test-files.test.js`
- `test/tnt-extra-credit-browser.test.js`
- `test/tnt-silver-box-browser.test.js`
- `test/tnt-silver-whole-unit-browser.test.js`
- `test/todo-badge-browser.test.js`
- `test/todo-book-medical-browser.test.js`
- `test/todo-collapse-browser.test.js`
- `test/todo-date-entry-browser.test.js`
- `test/todo-emergency-note-browser.test.js`
- `test/todo-emergency-note.test.js`
- `test/todo-new-people-ignored-browser.test.js`
- `test/todo-note-child-browser.test.js`
- `test/todo-note-layout-browser.test.js`
- `test/todo-note-reply-browser.test.js`
- `test/todo-notes-layout-real-browser.test.js`
- `test/todo-tonight-browser.test.js`
- `test/told-no-date-browser.test.js`
- `test/tonight-class-browser.test.js`
- `test/topbar-phone-browser.test.js`
- `test/touch-targets-browser.test.js`
- `test/trail-browser.test.js`
- `test/unchecked-features-browser.test.js`
- `test/undo-autosave-browser.test.js`
- `test/uniform-bulk-browser.test.js`
- `test/uniform-given-browser.test.js`
- `test/uniform-given.test.js`
- `test/uniform-order-browser.test.js`
- `test/uniform-order.test.js`
- `test/uniforms-cards-browser.test.js`
- `test/update-autosave-browser.test.js`
- `test/update-launch-browser.test.js`
- `test/ux-small-fixes-browser.test.js`
- `test/ux20-club-night-browser.test.js`
- `test/ux20-files-drafts-browser.test.js`
- `test/ux20-roster-teams-calendar-browser.test.js`
- `test/validate-future.test.js`
- `test/validate.test.js`
- `test/versions.test.js`
- `test/wording.test.js`

<!-- test-inventory:end -->

## Changing and deploying

1. Edit in `dev/app/`. Bump the version line of every `.js` file and the `app-version` / `app-build` meta tags in `index.html` that you changed. Two version numbers live in `index.html`: `app-version` is the live release (N.N.Nx, with a required letter such as 1.51.28c), and `app-candidate` with `app-candidate-build` is the next playtest candidate. The playtest site appends the single lowercase letter in `app-candidate-build` to `app-candidate`. For example, `a` gives `1.51.29a`, followed by `1.51.29b` for `b`. Advance the letter for each playtest build that changes the source. To promote a playtest build, append its `app-candidate-build` letter to `app-candidate` and set `app-version` to that full version (for example, `1.51.29` and `d` become `1.51.29d`). Then choose the next numeric candidate and start its build letter at `a`. For a small correction to the current live release, advance its letter. Stay in the 1.51.x series. Never change the data-file format version for this. `make-deploy.sh` refuses to refresh `deploy/` if a changed file kept its old version. Feature branches use `AWANA_SCRATCH_TASK=<task> sh make-deploy.sh <channel> --scratch <dir>` with a folder outside the checkout and deployment tree. Reuse requires the same task and checkout. To build deliberately from a detached HEAD, run `sh make-deploy.sh <channel> --allow-detached`. The builder stamps the full commit SHA and records the successful build in the `Detached builds` section of `docs/handoff.md`, the handoff index.
2. Run the tests. Add a test for anything new.
3. Document completed backlog items in the release entry in `CHANGELOG.md` and regenerate `version-history.html` with `node dev/tools/changelog-html.js version-history.html`. Move those completed entries and their publication notes to `docs/retired/BACKLOG-done-<date>.md`. Review the remaining public titles and scope estimates in `BACKLOG.md` for real names, identifying information, and security details. Mark sensitive items `publish: private`. After installing dependencies with `npm install`, run `sh make-deploy.sh live` on `public` or `main` for a live release. The build copies the history and generates `deploy/app/backlog.html` beside it from the explicitly marked public fields. Backlog page changes require a new release ID so the service worker refreshes its offline copy. The publishing checks reject completed entries still in the active backlog and a generated page that differs from its source.
4. Commit the rebuilt `deploy/` with the code (it is tracked). Deploy only when asked.
5. Hard-refresh the page. The splash screen and the header show the version; the Debug tab shows every file's version and date.
6. The version history page (`version-history.html`, copied into each deploy) is public and is the record of what changed. It is updated by the build; no separate upload is needed.

Script load order matters and is enforced by `versions.test.js`. Google Drive is optional and stays off until configured. The Drive integration uses `drive-config.js`, `drive.js` and `app-drive.js`.

<!-- script-inventory:start -->

### Page scripts in load order

- `csv.js`
- `info.js`
- `model.js`
- `planning-center.js`
- `planning-center-identity.js`
- `pc-registrations.js`
- `calendar.js`
- `rotation.js`
- `teams.js`
- `catalog.js`
- `season.js`
- `datamerge.js`
- `flagtrail.js`
- `location-registry.js`
- `location-code.js`
- `teamplan.js`
- `calendar-safety.js`
- `pace.js`
- `signoff-review.js`
- `attendance-followup.js`
- `intake.js`
- `check.js`
- `validate.js`
- `todo.js`
- `reports.js`
- `reports-season.js`
- `slides.js`
- `stats.js`
- `store.js`
- `save-receipt.js`
- `app.js`
- `app-reports.js`
- `app-ask.js`
- `app-season.js`
- `app-calendar-maker.js`
- `app-person.js`
- `app-signoff-review.js`
- `app-pc-connect.js`
- `app-pc-roster.js`
- `app-attendance-followup.js`
- `app-todo.js`
- `app-teamgrid.js`
- `app-stats.js`
- `app-store.js`
- `app-options.js`
- `app-update.js`
- `app-sw.js`
- `app-info.js`
- `app-flagpop.js`
- `app-help.js`
- `app-trail.js`
- `app-merge.js`
- `app-flagmode.js`
- `app-flagmarks.js`
- `app-tools.js`
- `app-search.js`
- `app-topbar.js`
- `drive-config.js`
- `drive.js`
- `app-drive.js`

### Other top-level app scripts

- `sw.js`

<!-- script-inventory:end -->

## Known open items

- `test/import-test-file.test.js` uses the invented TEST export in `dev/test-data/` (`20261028 -- demo-club-2026-27 TEST.csv`) by default and makes the planted test export from whichever export it is given. To run it on a real Planning Center export, pass that export's path as the first argument. No environment setting switches it. It passes 9 of 9 with the 10/28 and 11/03 exports; the matched count comes from the file, not a fixed number.
- Pace thresholds (`Pace.CFG`) are first guesses; tune them when real sign-off dates are in, and look at the pace views with real data in a real browser.
- The demo club has no sign-off dates, so Try it out only shows pace's empty states.
- Not yet verified for accessibility: a real screen reader (NVDA, VoiceOver), 200% zoom, Windows high contrast, Firefox and Safari (see `docs/retired/UX-REVIEW-2026-11-03.md`).
- Color teams: the projection solves quarters in order with no look-ahead, so the **last open quarter can come out one child uneven** (the grid shows a red note naming it); the demo data has no "ready to lock" quarter (it depends on the day); the balancing goals reset when a new season starts (`newSeason` clears the whole plan); Planning Center registrations do not yet get a friend placement, and the Visitor tab and the per-class grade rules are parts 2 and 3 of `docs/superpowers/specs/2026-11-03-color-teams-design.md`.
- Color teams: part 1 (the year plan) is built and described in `docs/reference/COLOR-TEAMS.md`; friend placement, the Visitor tab and per-class rules were dropped (2026-11-11); the mid-quarter move is built (`docs/superpowers/specs/2026-11-12-mid-quarter-moves.md`).

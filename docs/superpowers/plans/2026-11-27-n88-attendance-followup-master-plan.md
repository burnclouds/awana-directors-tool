# N88 master plan: Attendance follow-up preview

Stage 1 (Opus, privacy), 2026-11-27. Written on branch `playtest` at `eeb9bc7` from a read of the source only. No tests were run for this plan. Line numbers refer to that commit. Input for stages 2 to 4 (implementation plan, build, verify with Opus privacy review at stage 4).

**Where the item comes from.** The N88 entry is in the main checkout's `BACKLOG.md` (P3, "needs the owner's decision", Stage: owner decision, then 1 master plan, Opus, privacy). It is not in this worktree's `BACKLOG.md`. Backlog text: a private preview of children with consecutive absences across held nights in a chosen class and date range. It shows the counted nights and the dates included: no cancelled nights, holidays, future dates, or weeks before a child joined. No messaging and no persistent flag on the child. Estimate 3 to 5 days. The Waiting list asks "whether N88 (attendance follow-up) is wanted at all", and `docs/superpowers/plans/2026-11-27-backlog-finish-plan.md` (D6, line 149) recommends "Not now; revisit after N72 Phase A has been used for a quarter." This plan is written so it is ready when the answer is yes; it does not change that recommendation (see D0).

**Hard limits for every stage.**
- No real data file is opened, copied or named. Tests use only the invented TEST fixture in `dev/test-data/` (the `awana-2026-27-TEST-…json` file loaded by `dev/app/test/lib/app-page.js`) or seasons built in the test from `Season.blank('2026-27')` with invented `TEST-…` ids and `TEST` names. A second file, when needed, is written to an `fs.mkdtempSync(os.tmpdir())` folder, never into the repository.
- **Nothing persistent.** No localStorage, sessionStorage, IndexedDB, Cache Storage, cookie, URL (path, query or hash), data-file field, `App.settings` entry, `config` key, History entry, Recent places entry, `App.places` entry, location-code field, flag, Update-now handoff field or saved bundle holds the class, the range, the threshold or any result. `Season.toJson` output is byte-for-byte the same before and after using the preview.
- **Nothing sent.** No network request is made by the feature. No message, email, text, share, copy-to-clipboard, `mailto:` or `sms:` link. Nothing is printed (the dialog is `noprint`).
- the owner's rule: volunteer and child data get the same privacy review. Every rule in section (e) applies to any person shown, child or adult.
- No commit, no push, no `make-deploy.sh` run, no change to `deploy/`.

---

## (a) Current code: held nights and attendance

All references are to `dev/app/` on `playtest` at `eeb9bc7`.

### Calendar rows (`calendar.js`)

| What | Line | Rule |
|---|---|---|
| Columns, including `Cancelled`, `No Club By Hand`, `Generated Break`, `Holiday`, `Recorded Night` | 7, 11 | |
| `isNight(r)` | 29 | Not an `Event` and `No Club` is not `'1'`. |
| `isExcused(r)` | 31 | A closed row with `Recorded Night = '0'`: a closure that had recorded activity. Gives Blue Jewel grace; is **not** a counted night. |
| `countsNight(r)` | 32 | `isNight(r)` or `Recorded Night = '1'` (a closed row that was really held). |
| `stateOf(r)` | 38 | `event`, `meets`, `cancelled` (No club with a `Cancelled` reason), else `planned` (No club). |
| `setState(row, state, reason)` | 39-49 | How a leader cancels a night; used by tests. |
| Generated calendar: `Holiday` text | 213-216 | A break sets `No Club = '1'` and `Holiday = <break name>`. The Easter-week flag sets `Holiday = 'Easter week'` with **`No Club` empty**, so that night still meets and can be held. |
| `tonightState(rows, today)` | 174 | N85's pure helper for today or yesterday. |

### Held nights and season boundary (`season.js`)

| What | Line | Rule |
|---|---|---|
| `MARKS = ['a','h','p','x']` | 17 | `a` is Present. `h`, `p`, `x` are handbook, participation and extra; they do not mean present. |
| `counted(rows)` | 717 | Map of every `countsNight` date to its quarter. |
| `setMark` | 723-733 | Present stamps the child's group (`m.g`). A child with no mark at all has no entry on the night. A night with nobody left is deleted (732). |
| `heldNights(s, calRows, isChild)` | 734-741 | **The one rule:** a date that is counted on the calendar **and** has at least one **child** (`Model.childTestOf(s.roster)`) with a Present mark. Volunteers' marks do not hold a night. Sorted. |
| `turnoutCounts` | 641-652 | Precedent: a child's turnout counts held nights **from their first attended night** ("a late start is not held against them"). |
| `recordedNightActivity`, `isRecordedClosure`, `isQuarterNight`, `graceDates` | 786-815 | Closures with recorded activity. Not held nights. |
| `newSeason` writes `config.carriedThrough` | 678, 699 | The closed year's last night. Attendance is **not** carried forward, only the old calendar until replaced. |
| `firstNight`, `dayAfter`, `seasonStart(s)` | 1507, 1510, 1511-1527 | The effective season start. Normally the first counted night (or an earlier recorded closure). A cancelled opening night moves it to the next counted night. When `carriedThrough` is set and the first night is on or before it, the start is the day after `carriedThrough`. |
| Volunteer absences (S11) | 1216-1277 | `addAbsence` 1225 (club nights only), `absenceList` 1251, `nightStatus` 1256 (`present`, `came`, `planned`, `none`; nothing stored), `volunteerNights` 1263, `volunteerExpected` 1272 (held nights less planned-out nights). This is the only existing absence logic; it is for adults and is **planned** absence, not missed attendance. |

### The app's night list and Tonight (`app-season.js`, `app-todo.js`)

| What | Line | Rule |
|---|---|---|
| `entered(d)` | 404 | Any mark on the night (looser than held). |
| `nightList()` | 405-410 | Every `countsNight` calendar row plus any entered date. Cancelled nights are not in it. |
| `defaultNight()` | 411-415 | Latest night on or before today. |
| `App.tonight()` | 427-436 | Today or yesterday; a class is entered when any of its active children has any mark (`att[id] !== undefined`, 433). |
| `classRooms()` | 443-445 | Classes with an active clubber, in `roomRank` order. Never `Volunteers`. |
| `App.tonightStrip()` | 446-452 | Adds the cancelled / No club state (N85). |
| `fileGeneration`, `clearReceipt`, `setSeason`, `adopt` | 9, 30, 31, 40 | File-switch boundary; N85 and N87 clear their page-memory state here. |
| N85 `myClass` | 12, 463-512 | Page-memory class context; `App.myClass.get()` gives `{ date, room, ... }` or null. |
| `attRoomOf`, `attPeople`, `roomsWithKids` | 583-585 | Adults are on one `Volunteers` list. |
| `renderAttend` | 607-633 | Reads `season.attendance[ui.attDate]`; count line uses `entered` (617). |
| `absenceClubDates` and the absence API | 1614-1619 | Club nights from the calendar (`isNight`) for volunteer absences. |
| `snap`, `rebase`, `App.signoffReviewData` | 7, 29, 93 | The last applied (committed) season plus `pending` when an editing tab holds a draft. N72's review reads this, not the live season. |
| Tonight strip render and clicks | `app-todo.js:113-133`, `:252-263` | Open my class, Change, Cover this class tonight. |
| Volunteer absences card on To do | `app-todo.js:149-155` | Next two club nights' planned absences, names linked to Person. |

### How reports read attendance per class and date (`reports-season.js`)

- `attendDates(ctx)` (240-260): children of a group filtered by `opts.room` (current roster class, `M.room(p)`), nights from `Season.heldNights`, Present is `season.attendance[d][id].a`. Cancelled dates (`Reports.cancelledDates`, `reports.js:485`) are shown but not counted (244-254).
- `inGroup` (20) uses `R.kids(master)` (`reports.js:17`): active clubbers only.
- Class membership is the **current** roster class. There is no class history; Present marks carry only the group stamp `g`.

### Precedent for a private, read-only review

N72 Phase A: `signoff-review.js` (pure, Node-testable, `module.exports` or `root.SignoffReview`) and `app-signoff-review.js` (a `<dialog class="noprint">` opened from a `data-sign-review` button in `#attendBar`, `index.html:154`, and on Person > Progress, `app-season.js:1278`). It reads `App.signoffReviewData()`, closes itself when the open season changes (`refresh`, `source !== App.season`), refers to rows by an in-memory index rather than a person ID in the DOM, and clears its state on `close`. Flag mode and the Bug button ignore anything inside a `dialog` (`app-flagmode.js:14`, `:124`). N88 follows this pattern exactly.

---

## (b) The rule for a consecutive absence

Stated plainly:

1. **A counted night** for a class is a date that is all of:
   - a held night (`Season.heldNights(season, calendar)`: counted on the calendar and at least one child present anywhere in the club);
   - on or after the effective range start and on or before the range end (below);
   - **before today** (D3);
   - not a night whose calendar row carries `Holiday` text (D2);
   - **entered for that class**: at least one child currently in the class has a Present mark that night. A held night where nobody in the class was marked is listed as "not entered for this class" and is skipped, because an unentered sheet is not an absence.
2. **Not a counted night** (listed with its reason, never counted, never breaks a run): cancelled (`stateOf = 'cancelled'`), No club (`planned`, including generated breaks), event, a closure with recorded activity (`isExcused`), a holiday week (D2), a calendar night with no child present anywhere (not held), not entered for this class, tonight (D3), a future date, before the season start.
3. **The child's own counted nights** are the class's counted nights on or after the child's joining date (section c).
4. **Absent** on a counted night means the child has no Present mark (`attendance[d][id].a` is falsy). A handbook, participation or extra mark without Present is still absent, the same as every attendance total.
5. **Missed in a row** is the number of the child's counted nights, counting back from the latest one, on which the child was absent, stopping at the first night they were present (D1: the current run).
6. A child is **listed** when missed in a row is at least the threshold (default 3, choices 2 to 6, D4).
7. Range start is the later of the chosen **From** date and `Season.seasonStart(season)`. That also keeps out everything on or before `config.carriedThrough`. Range end is the earlier of the chosen **Through** date and yesterday.

Children included: active clubbers (`Model.isActive`, `Model.isClubber`) whose current class is the chosen class. Inactive children are left out. Volunteers are not offered (D5).

The rule lives in one pure function so the app and tests share it:

```
AttendanceFollowup.preview(season, calRows, {
  room,            // class name
  people,          // [{ id, joined }] for the class, built by the app: no names
  from, through,   // 'YYYY-MM-DD'
  today,           // 'YYYY-MM-DD'
  threshold,       // integer 2..6
  isChild          // optional, tests only (as heldNights)
}) -> {
  from, through,                       // effective bounds after clamping
  nights: [{ date, counted, reason }], // every calendar or attendance date in the range, reason '' when counted
  listed: [{ id, missed, since, lastPresent, counted, joinedFrom }],
  belowThreshold: n,                   // a number only, no ids
  unknownJoin: [id]                    // D6
}
```

`reason` is one of `cancelled`, `no-club`, `event`, `closure`, `holiday`, `not-held`, `not-entered`, `tonight`, `future`, `before-start`. When a date has several calendar rows, a row that counts wins (as `counted` does at `season.js:717`); otherwise the first non-event row gives the reason, as `closedRow` does (`app-season.js:453-456`).

New file `dev/app/attendance-followup.js` (about 80 lines), same shape as `signoff-review.js`. It never reads names, contacts, medical fields or notes.

---

## (c) The child's joining date

- **Source:** the roster's `x_FirstSeen` (`Model.X.FIRST_SEEN`, `model.js:26`), set once to the import date when a person first appears (`seedPerson`, `model.js:191`) and shown on the Person tab as "On the roster since" (`app-person.js:90`). Planning Center exports in this app have no registration-date column, so this is the only stored date.
- **Earlier Present wins:** a child can have Present marks before `x_FirstSeen` (paper attendance entered after a later first import, or a guest added by hand later). The joining date is the earlier of `x_FirstSeen` and the child's first Present mark in this file. So a child is never counted absent before a night they are known to have attended, and never before they were on the roster.
- **Carried-over children:** `x_FirstSeen` from an earlier year is before the season start, so the range start (b7) governs.
- **Missing or invalid `x_FirstSeen`** (blank, or not a real date per `Season.isRealDate`):
  - with a Present mark this season, the first Present mark is the joining date;
  - with no Present mark at all, the child is **not counted** and appears in a short "Joining date not known" line under the list (D6). The line says why: "On the roster with no date, and not marked present this season." Nothing is guessed.
- The joining date is shown per listed child ("counted from 10/7") when it is later than the range start, so the leader sees why that child has fewer counted nights.
- Nothing is written back: the joining date is computed each time and never stored.

---

## (d) The screen

### Where it sits

A button **Attendance follow-up** in `#attendBar` (`index.html:149-158`), next to **Review sign-off dates** (154), shown when a season and roster are open. It opens a modal `<dialog id="attendFollowup" class="noprint" aria-labelledby="attendFollowupTitle">` built by a new `dev/app/app-attendance-followup.js` (about 150 lines), modelled on `app-signoff-review.js`. Not on the Tonight strip and not on To do: the strip is about tonight's work, and a list of children who have been missing should take a deliberate step (D7).

### Controls (one row, wraps on a phone)

- **Class**: a select of `classRooms()` (classes with an active clubber; never Volunteers). Default: the Attendance sheet's class when it is a child class, else the N85 kept class (`App.myClass.get()?.room`), else the first class. One class at a time; no "All classes" (D8).
- **From** and **Through**: `<input type="date">`. Default From is `Season.seasonStart(season)`; default Through is yesterday. `min` is the season start; `max` is yesterday.
- **Missed at least**: a select `2`..`6` nights in a row, default 3 (D4).
- Changing any control redraws at once (no Apply button). The values live in the dialog's closure only and are dropped on close.

### What it shows

1. A status line (`role="status"`): "Sparks 2 · 9/2 to 11/18 · 9 counted nights." Plus "Unapplied edits are excluded." when `App.signoffReviewData().pending` is true, and "Attendance hasn't been entered for this class on any held night in this range." when none counted.
2. **Counted nights** (always visible, not behind a toggle): the dates, short form, comma separated, in order: "9/2, 9/9, 9/16, …".
3. **Not counted** (a `<details>` open by default): one line per skipped date with its reason in words: "9/30 · Cancelled (TEST reason)", "11/25 · No club (Thanksgiving break)", "4/1 · Easter week", "10/14 · Not entered for this class", "11/25 · Tonight", "12/2 · Still ahead".
4. **The list**, a table: Name · Missed in a row · Since (first missed night of the run) · Last present (or "not this season") · Counted nights for this child (with "from 10/7" when joined later). Sorted by missed in a row, most first, then name. Names come from the open roster (`Model.fullName`) and are drawn only into this table.
5. Below the table: "N other children in this class missed fewer than 3 in a row." (a number only) and the "Joining date not known" line when it applies (c).
6. A one-line note: "Private preview. Nothing here is saved, printed or sent. Close it when you are done."
7. **Close** button. Escape closes too.

No row actions (no Open Person, no Open Attendance, no flag, no copy) in the first version (D9). That keeps the preview from becoming a messaging or tracking path.

### Lifecycle

- `open()` sets `source = App.season` and draws. `App.onRefresh` redraws while open and **closes** the dialog when `App.season !== source` (file switch, new file, merge), as `app-signoff-review.js` does.
- `close` empties `dialog.innerHTML` and sets every closure variable to null, so no child name stays in the DOM after the dialog is closed.
- No `data-` attribute carries a person ID; the table has no per-row data attributes at all.

---

## (e) Privacy rules and the test that proves them

**Rules.**
1. **Stored:** nothing. The class, range, threshold and results exist only in the dialog's closure while it is open. Not in localStorage (including `awana.settings`), sessionStorage (including the Update-now handoff, `app-update.js:55-61`), IndexedDB, cookies, Cache Storage, the URL, the data file, `config`, History, Undo, `App.places`, Recent places (`app-trail.js:84`), flags, location codes or saved bundles. The dialog does not call `App.showTab`, `App.changed`, `touchSeason`, `App.commitScope` or any `Season.set*` function.
2. **Sent:** nothing. No `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, image beacon or Drive call. No clipboard write.
3. **Messages:** none. No `mailto:`, `sms:`, `tel:` link, share sheet, email or text template, no contact field shown (no phone, email, address, parent name).
4. **Flag on the child:** none. No "needs follow-up" mark, no note, no badge on the child elsewhere in the app. Flag mode and the Bug button already ignore dialog content (`app-flagmode.js:14`, `:124`).
5. **Printed:** never. The dialog is `noprint`; there is no Print button.
6. **Shown:** only the child's name, a count of nights, and dates. No medical, allergy, emergency, photo-permission, grade, birthdate or registration field.
7. **Gone on close:** after Close, Escape or a file switch, no child name from the preview remains in the DOM.
8. **Same rules for adults** (the owner's rule): if volunteers are ever added (D5), every rule above applies unchanged, and a planned absence (`Season.nightStatus` `planned`) is never counted as missed.

**Proof (browser test, `attendance-followup-browser.test.js`, case "nothing stored, nothing sent").** Pattern from `cover-packet-browser.test.js:346-372`:
- Before: snapshot `App.snapshotJson()`, `App.dirty()`, `App.editSeq()`, `{ ...localStorage }`, `{ ...sessionStorage }`, `await indexedDB.databases()`, `document.cookie`, `await caches.keys()`, `location.href`, `history.length`, `App.season.history.length`, `App.trail.places()`, `JSON.stringify(App.places ? Object.keys(App.places) : [])`, `App.locationViews.attend.get()`, and the browser context's cookies.
- `page.on('request')` records every request from this point.
- Open the dialog, change class, From, Through and threshold, expand and collapse Not counted, press Escape, reopen, Close.
- After: every snapshot value is identical; the request list is empty; `document.body.innerText` contains none of the listed TEST children's names; `#attendFollowup` has no child elements; no element in the document has a `data-*` attribute equal to any `x_ClubberID` in `App.master.people`.
- During: with print media emulated, `#attendFollowup` computes `display: none`. With flag mode on, a click inside the dialog adds no flag (`Season.flagList(App.season).length` unchanged).

**Proof (Node source check, in `attendance-followup.test.js`).** Read both new files as text and assert they contain none of: `localStorage`, `sessionStorage`, `indexedDB`, `document.cookie`, `caches`, `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket`, `navigator.clipboard`, `mailto:`, `sms:`, `tel:`, `pushState`, `replaceState`, `location.hash`, `location.search`, `App.changed`, `commitScope`, `touchSeason`, `Season.set`, `addFlag`. And that the pure module does not reference `fullName`, `Model.C` or any roster column other than through the `people` argument.

---

## (f) Acceptance criteria

Fixture for 1 to 12 (Node, invented): `Season.blank('2026-27')`, a calendar of ten Wednesday club nights from 2026-09-02, one row Cancelled (`TEST reason`), one No club with `Holiday = 'TEST break'`, one meeting row with `Holiday = 'Easter week'`, one Event; class `TEST Sparks A` with children `TEST-K1`..`TEST-K5`; class `TEST Sparks B` with `TEST-K6`; an adult `TEST-V1`.

1. A night is counted for a class only when it is held, in range, before today, has no `Holiday` text, and at least one child of that class is present. Each other date in range is returned with the reason from (b).
2. A cancelled night, a No club night, an event, a closure with `Recorded Night = '0'` and a holiday-week night never count and never break or extend a run.
3. A held night where no child in the class was marked present is `not-entered` for that class and still counted for another class that was entered.
4. A calendar night where only `TEST-V1` (a volunteer) is present is `not-held`.
5. Today and later dates are `tonight` and `future`, never counted, even with marks on them.
6. A child absent on the last three counted nights after being present before them has `missed: 3`, `since` = the first of those three, `lastPresent` = the night before.
7. A child with a handbook mark but no Present mark on a counted night is absent on that night.
8. A child whose `x_FirstSeen` is after the range start is counted only from the first counted night on or after that date, and `joinedFrom` says so.
9. A child with Present marks before `x_FirstSeen` is counted from the first Present mark.
10. A child with blank `x_FirstSeen` and no Present mark is in `unknownJoin`, not in `listed`; with blank `x_FirstSeen` and a Present mark, they are counted from that mark.
11. A From date before `Season.seasonStart` is clamped to it; with `config.carriedThrough` set, nothing on or before it is in `nights`.
12. `listed` holds only children at or above the threshold; `belowThreshold` is a number; the result contains no names.
13. The Attendance tab shows an **Attendance follow-up** button when a season is open; it opens the dialog on the sheet's class with From = season start, Through = yesterday, threshold 3.
14. The dialog lists the counted nights' dates, the not-counted dates with reasons in words, and the children table with the five columns from (d).
15. Changing class, From, Through or threshold redraws the list without any other tab changing.
16. With an attendance draft held (Hold changes on, a box ticked, not applied), the dialog uses the applied marks and says "Unapplied edits are excluded."
17. Opening another TEST file while the dialog is open closes it; reopening shows the new file's classes.
18. The privacy proof in (e) passes: nothing stored, no request, no names left in the DOM after close, no person ID in a `data-` attribute, not displayed in print media, flag mode inert inside it.
19. The Volunteers class is never offered.
20. At 390px wide the controls wrap, buttons are at least 44px high, and the page has no horizontal scroll.
21. Existing tests `signoff-review-browser`, `tonight-class-browser`, `todo-tonight-browser`, `held-nights-agree`, `club-night-rule` and `absences` pass unchanged; `Season.heldNights` and `App.tonight()` outputs are unchanged.
22. No page errors during any browser case.

---

## (g) Test plan

**Node (pure logic), runs in the agent sandbox.**
- New `dev/app/test/attendance-followup.test.js`: criteria 1 to 12 plus the source check in (e). Styled like `signoff-review.test.js` (`require('../season.js')`, `require('../attendance-followup.js')`, `node:assert/strict`). Uses `isChild` for the volunteer case, as `heldNights` allows.
- Regression: `club-night-rule.test.js`, `held-nights-agree.test.js`, `held.test.js`, `absences.test.js`, `versions.test.js` (add the dependency pairs `['attendance-followup.js', 'season.js']` and `['app-attendance-followup.js', 'app-season.js']` to the list at `test/versions.test.js:33`), `check-docs-for-names.test.js`.
- Commands, from the repository root:
  - `cd dev/app && node test/attendance-followup.test.js`
  - `sh dev/tools/run-tests.sh --node-only followup`
  - `sh dev/tools/run-tests.sh --node-only club-night`
  - `sh dev/tools/run-tests.sh --node-only held`
  - `sh dev/tools/run-tests.sh --node-only versions`

**Browser (Playwright). Needs a normal terminal:** the agent sandbox cannot launch Chromium, so burnclouds runs these.
- New `dev/app/test/attendance-followup-browser.test.js`, using `require('./lib/app-page').open()` like `signoff-review-browser.test.js`. Sets `App.today` before building marks, replaces the calendar and attendance inside `App.commitScope` with invented TEST rows (as `signoff-review-browser.test.js:13-27` does), then covers criteria 13 to 20 and 22. The file-switch case writes a TEST-named variant to an `os.tmpdir()` folder and opens it, or calls `App.openSeason(text, { discardOk: true })`.
- Regression (unchanged): `signoff-review-browser`, `tonight-class-browser`, `todo-tonight-browser`, `attend-steps-browser`, `a11y-browser`, `service-worker-browser` (new script files in the shell).
- Commands (normal terminal, repository root, `NODE_PATH` pointing at a `node_modules` that holds Playwright):
  - `sh dev/tools/run-tests.sh followup` (runs both new files)
  - `sh dev/tools/run-tests.sh signoff-review`
  - `sh dev/tools/run-tests.sh tonight`
  - single file: `cd dev/app && node test/attendance-followup-browser.test.js`
- **Full sweep:** only before a commit, and only after burnclouds confirms (AGENTS.md line 21).

---

## (h) Decisions for burnclouds

- **[burnclouds] D0. Build it at all, and when?** Recommended: **not now**, as the finish plan says (D6): revisit after N72 Phase A has been used for a quarter. When it goes ahead, build it as planned here. The plan does not need to change in the meantime unless the held-night rule does.
- **[burnclouds] D1. Which run counts?** Recommended: **the current run**, counted back from the latest counted night. That is "who has been missing lately". The alternative, the longest run anywhere in the range, would list a child who missed three nights in September and has come every week since.
- **[burnclouds] D2. Holiday-week nights that still met** (a meeting row with `Holiday` text, today only "Easter week"). Recommended: **not counted**, listed as "Easter week", because the backlog says no holidays and turnout that week is not a follow-up signal. Holidays that closed club are already excluded as No club.
- **[burnclouds] D3. Tonight.** Recommended: **leave today out** and end the range at yesterday, so a sheet still being entered tonight never shows children as missing. The day after club the night is included.
- **[burnclouds] D4. Threshold.** Recommended: **3 in a row by default**, choosable 2 to 6 on the screen, not saved.
- **[burnclouds] D5. Volunteers.** Recommended: **children only** in this item. Volunteer planned absences already exist (S11). If volunteers are wanted later, it is a separate item with the same privacy review, and a planned absence never counts as missed.
- **[burnclouds] D6. Joining date not known** (no `x_FirstSeen`, never present this season). Recommended: **not counted, shown on one line** under the list with the reason. The alternative, counting from the season start, could list a child who joined last week as missing all season.
- **[burnclouds] D7. Where the button sits.** Recommended: **Attendance tab bar only**, beside Review sign-off dates. Not on the Tonight strip or To do.
- **[burnclouds] D8. One class or all classes.** Recommended: **one class at a time**, so a leader sees only the class they are choosing to look at. All classes for a director could follow later.
- **[burnclouds] D9. Row actions.** Recommended: **none** in the first version (no Open Person, no copy, no print). The leader closes the preview and follows up in person. An "Open Person" link could be added later; it would add the child to Recent places (existing behavior), which is why it is left out.

---

## Handoff to stage 2

Files to add: `dev/app/attendance-followup.js` (pure rule), `dev/app/app-attendance-followup.js` (dialog), `dev/app/test/attendance-followup.test.js`, `dev/app/test/attendance-followup-browser.test.js`. Files to touch: `index.html` (button in `#attendBar` beside line 154; two `<script>` tags beside `signoff-review.js` at 857 and `app-signoff-review.js` at 873; a help line in the Attendance help), `app-season.js` (only if a small `App.followupData()` is preferred over reusing `App.signoffReviewData()` at 93; reuse is recommended), `style.css` (a few lines for the dialog table and phone wrap), `test/versions.test.js` (dependency pairs). Each new and touched file gets its `AwanaVersions` entry. Keep the code outside `BEGIN PLAYTEST` / `END PLAYTEST` blocks. Changelog and backlog ticks belong to stage 4. Run `check-docs-for-names` before any push.

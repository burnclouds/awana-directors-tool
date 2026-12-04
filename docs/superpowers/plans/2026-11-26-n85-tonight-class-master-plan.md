# Master plan: N85 (Open my class from the Tonight strip)

Stage 1 (Opus, UX recommendation), 2026-11-26. Input for stages 2 to 4 (Astra implementation plan, Sol build, Sonnet verify with Opus review at stage 4). Written on branch `playtest` at `48eed0f` from a read of the source only. No tests were run for this plan.

**Where the item comes from.** The N85 entry is in the main checkout's `BACKLOG.md` (P2, "Start tonight's class in one tap", Stage: 1 master plan, then 2 to 4). It is not in this worktree's `BACKLOG.md`. Backlog text: add an **Open my class** action to the Tonight strip. It keeps the club night and class for the session and moves between attendance, sign-offs and that class's print preview with the same context. Show a clear state for a cancelled or future night. Keep the preference in memory only: no child's name or ID in a URL or saved setting. Acceptance: browser tests for a cancelled night, a historical night, and switching files while the page is open. Estimate 2 to 3 days. Publication note: "Start tonight's class in one tap | Open attendance, sign-offs and a class print from one button on the club-night strip, with the night and class kept in view."

**Hard limits for every stage.**
- No real data file is opened, copied or named. Tests use only the invented TEST fixture in `dev/test-data/` (the `awana-2026-27-TEST-…json` file) or text built in the test from it or from `Season.blank(...)`. A test that needs a second file writes a TEST-named variant to an `os.tmpdir()` folder, never into the repository.
- **Nothing persistent.** No localStorage, sessionStorage, IndexedDB, Cache Storage, cookie, URL (path, query or hash), data-file field, `App.settings` entry, Recent places entry, location-code field or Update-now handoff field holds the kept night or class. `Season.toJson` output is byte-for-byte the same before and after using the flow.
- **No change to current live output outside the feature.** 1.51.22 is not released. The existing strip text, the three existing Go buttons, `App.tonight()`'s return value, Start on (`applyStartTab`), every report's printed pages and every existing tab's behavior when the flow is not in use stay as they are. The new bar is screen-only (`noprint`).
- No commit, no push, no `make-deploy.sh` run, no change to `deploy/`.

---

## 1. Goal and non-goals

**Goal.** On a club night a leader taps **Open my class** on the Tonight strip, picks their class once, and then moves between that class's Attendance sheet, its sign-offs (Person > Progress, walking the class) and its print preview (Reports > Progress sheets for that class) with one small bar that always says which class and which night they are working on, and says plainly when that night is cancelled, in the past or still ahead.

**Non-goals.**
- No "who am I" or leader-to-class assignment. "My class" is the class picked on this page, this session.
- No change to how marks, sign-off dates or the **Today** button work. A sign-off typed during the flow is dated exactly as it is today.
- No new report, no change to report contents, no change to quarter-lock prompts on print.
- No strip on a day that is neither a club night nor the day after one (other than the cancelled case in 4.1).

---

## 2. Current code (a)

All references are to `dev/app/` on `playtest` at `48eed0f`.

### 2.1 The Tonight strip and its resolver

- **Render:** `app-todo.js:121-123`. `App.tonight()` is called; when it returns a night, a `<section class="tonightstrip">` is drawn with "classes entered N of M", "games entered", "awards to announce", each with a `button[data-tonight]` (`attend`, `games`, `awards`) and the note "(not counted in the To do number)". It is prepended to the To do page at `:124`.
- **Click:** `app-todo.js:226` routes `button[data-tonight]` to `App.tonightGo(kind)`.
- **Resolver:** `app-season.js:420-431`, `App.tonight()`. Returns `null` unless a season and roster are open and **today or yesterday** is in `nightList()`. Returns `{ date, rooms, roomsEntered, firstMissingRoom, games, gamesEntered, toAnnounce }`. Rooms are the classes with an active clubber (`:426-428`), sorted by `Model.roomRank`.
- **Go:** `app-season.js:432-437`, `App.tonightGo`. `attend` sets `ui.attDate` and `ui.attRoom` (first missing class) then `App.showTab('attend')`.
- **Night list:** `app-season.js:398-410`. `entered(d)` is "any mark on that night" (`:399`). `nightList()` (`:400-405`) is every calendar row where `Calendar.countsNight` is true plus any date with marks. `defaultNight()` (`:406-410`) is the latest night on or before today.
- **Club-night rule:** `calendar.js:29-38`. `isNight` (not an Event, not No Club), `countsNight` (a night, or a closed row with `Recorded Night = '1'`), `stateOf` (`event`, `meets`, `cancelled` when a No Club row has a `Cancelled` reason, else `planned`). `setState` at `:39-49` (with a PLAYTEST block at `:42-44`). **A cancelled night is not in `nightList()`, so today `App.tonight()` returns `null` on a cancelled night and the strip simply does not appear.** That is the gap N85 must close for "a clear state for a cancelled night".
- **Start on:** `app-season.js:411-419` uses the same today-or-yesterday rule (option at `app-options.js:97`). Not changed.
- **Styles:** `style.css:730-733` (`.tonightstrip`, 44px buttons on phones).
- **Tabs:** `index.html:44-49` (Tonight group: To do, Attendance, Color team games, Awards). `App.showTab` is `app.js:477-497`; it settles a held draft first (`:480`) and calls `App.trail.arrived()` (`:496`).

### 2.2 The three class selectors

| Place | Selector | State | Where |
|---|---|---|---|
| Attendance | `#attRoom` in `#attendBar` (`index.html:147-153`, picker at `:149`); night `#attDate` drawn into `#attDateWrap` | `ui.attDate`, `ui.attRoom` in `app-season.js:12` | Drawn in `renderAttend` `app-season.js:477-504`. A missing class **silently falls back to the first class** (`:482`). The count line says "night not entered yet" (`:491`). Picker changes `:574-576`, arrows `:578-584`. Location adapter `:507-524`, Recent place `:525-526`, Back to Attendance `:533-550`. |
| Sign-offs (Person > Progress) | `#peClass` inside `#peFilter` (`index.html:132`), `#pePerson` (`:136`) | `ui.role/group/cls/id/sub` in `app-person.js:7` | `render` `app-person.js:156-172`; a missing class falls back to `All` (`:161`); the first person in the list is picked when none is (`:163`). Picker changes `:240-242`. `App.showPerson` `:341` always resets `cls` to `All`. A child with no progress sheet (Puggles, volunteers) opens on Registration (`:9-11`). Progress is not a tab of its own (help, `index.html:510-513`). |
| Class print preview (Reports) | `#oRoomSel` (`index.html:785`) | `sel.value` (`#rSel`), `psAll`, `psAuto` in `app.js:1054` | `configureReportControls` `app.js:1161-1182` (room list at `:1174-1178`; Progress sheets drops Puggles, `:1176`); `effectiveRoom` `:1058`; draw `renderReportCore` `:1183-1201`; location adapter `App.locationViews.reports` `:1208-1243` (sets `oRoomSel` and reports a missing class as skipped, `:1231-1236`); `App.showReport` `:1294`; user change on the class picker clears `psAuto` `:1295`. The Class binder bundle is `reports.js:413` (`perClass`, takes the class from `#oRoomSel`, `app.js:1003-1007`); Progress sheets is `reports.js:400`. |

### 2.3 File and session boundaries

- `app-season.js:9` `fileGeneration`; `:29` `clearReceipt()` bumps it.
- `app-season.js:30` `setSeason(s, opts)`: a new file unless `opts.refresh` (a merged Drive save showing what it saved). Called from `openParsed` (`:334-335`) and the merge screen (`:35`).
- `app-season.js:39` `adopt(s)`: a new blank file around the roster.
- `app-season.js:315-317` `App.openSeason`: an unsaved file asks "Discard unsaved changes?" first; No keeps the old file.
- `app.js:1985` `App.loadData`: a Planning Center import can change the roster (and so the class list) without changing the file.
- `app-update.js:55-61` `stash()` carries `App.places[App.tab]` (for Attendance: night and class) through Update now in sessionStorage; `:82-95` restores it. The kept context must not be added there.

---

## 3. Session context (b)

**What is kept.** One module-private variable in `app-season.js`, next to `App.tonight`:

```
let myClass = null;      // N85: { date: 'YYYY-MM-DD' or '', room: '<class name>', gen: <fileGeneration when set> }. Page memory only.
```

- `date` is the club night the flow is about. It starts as `App.tonight().date` (today, or yesterday the day after a club night). It is `''` when the night is cancelled (4.1).
- `room` is a class name exactly as `Model.room` returns it. Only classes with an active clubber are offered (the same list as `App.tonight`, `app-season.js:426-428`), so `Volunteers` is never "my class".
- `gen` is `fileGeneration` at the moment it was set.

**Why here.** `app-season.js` already owns `ui.attDate/attRoom`, `nightList()`, `entered()`, `fileGeneration` and `App.tonight`. A new module would need a script tag, a version entry and service-worker list changes for about 60 lines.

**API (for stage 2 to refine):** `App.myClass = { get(), open(room), step(kind), clear(why) }`, plus `App.myClassBar(tab)` returning the bar's HTML (or `''`).
- `get()` returns `null` when `myClass` is null, no season is open, or `myClass.gen !== fileGeneration`. Otherwise it returns a copy plus derived fields: `state` (`tonight`, `past`, `ahead`, `cancelled`), `entered` (bool), `missing` (bool: the class has no active clubber in the open file).
- `open(room)` validates `room` against the current class list, sets `myClass = { date, room, gen }` and runs `step('attend')`.

**When it changes.**
- The Attendance night picker or arrows (`app-season.js:574-584`) while `myClass` is set: `date` follows `ui.attDate`. Reason: the leader who steps to last week's night and then taps Sign-offs and back must land on the night they chose, not be pulled back to tonight.
- Any of the three class pickers set to a specific class while `myClass` is set: `room` follows. "All" / "All classes" leaves `room` unchanged. Reason: one class at a time, and the bar never disagrees with the last class the leader picked.

**When it clears.**
- **File switch:** in `setSeason` when `!opts?.refresh` and in `adopt`, beside `clearReceipt()` (`app-season.js:30`, `:39`), set `myClass = null`. The `gen` check in `get()` is a second guard. A same-file refresh (`opts.refresh`) keeps it. A merge from the merge screen calls `setSeason` without `refresh`, so it clears too; that is the safe side and matches the save receipt.
- **Cancelled night:** when `date` stops being a club night (`countsNight` false on its calendar row, for example the leader marks it Cancelled on the Calendar tab mid-flow), `date` is set to `''` and the class is kept, so sign-offs and print still work and the bar says the night is cancelled (4.1).
- **Page reload, Update now, closing the tab:** memory is gone. Nothing is added to `stash()`, so after Update now the page opens on the tab and place it carries today (existing behavior) with no bar.
- **Done:** a **Done** button on the bar clears it.

---

## 4. The flow (c)

### 4.1 The strip

Existing text and Go buttons are unchanged. One addition at the end, before the "(not counted …)" note:

- No class kept yet: `My class <select data-myclass>` (classes with an active clubber, in `roomRank` order, with a first "Choose" option) and `<button data-tonight="myclass">Open my class</button>`, disabled until a class is chosen.
- Class kept: `<button data-tonight="myclass">Open my class (Sparks 2)</button>` and a small `Change` button that shows the picker again.

**Cancelled or No club tonight (new strip state).** When today, else yesterday, has a calendar row on the club's day that is not a counted night and `Calendar.stateOf` is `cancelled` or `planned`, draw `<section class="tonightstrip tonightoff">` with: `<b>Wed 11/11:</b> no club tonight (Cancelled: <reason>)` or `(No club)`, then `Attendance is closed for this night. Sign-offs and prints still open.` and the same **Open my class** control. Open my class then keeps `date: ''` and goes to Sign-offs, not Attendance. The existing counts and Go buttons are not drawn, because `App.tonight()` is still `null` (its return value is not changed). See [burnclouds] D2.

A pure helper decides the strip's night and state, so it can be tested in Node: `Calendar.tonightState(rows, today)` returns `{ date, state }` with `state` one of `meets`, `cancelled`, `planned`, or `null`, using today then yesterday, and the existing `countsNight` / `stateOf`. `App.tonight` is not rewritten to use it, so its output cannot drift.

### 4.2 The bar

`<div id="myClassBar" class="myclassbar noprint" role="region" aria-label="My class">` placed at the top of `#tab-attend`, `#tab-person` and `#tab-reports`, above each tab's own bar. It is drawn only while `App.myClass.get()` is not null, and only on those three tabs. Contents:

`My class: <b>Sparks 2</b> · Wed 11/11 · <state words>` then three buttons **Attendance**, **Sign-offs**, **Print preview** (the one for the current tab has `aria-current="page"` and is disabled) and **Done**. When the tab's own picker shows another class than `room` (reached by a Go, a flag, a Recent place or a name link), the bar adds `This page shows <other class>.` and the step buttons still go to my class.

Phones: the bar wraps; buttons keep the 44px minimum from `style.css:733`.

### 4.3 The steps and how each tab reads the context

| Step | What it does | Reads |
|---|---|---|
| **Attendance** | `ui.attDate = date` when `date` is in `nightList()`; `ui.attRoom = room` when it is in `roomsWithKids()`; `App.showTab('attend')`. Disabled when `date === ''`. | `date`, `room`. The sheet itself is drawn by the existing `renderAttend`; nothing in it changes. |
| **Sign-offs** | New `App.showPersonClass(room)` in `app-person.js`: `role = 'kid'`, `group = Model.groupOf(room)`, `cls = room`, `q = ''`, `sub = 'progress'`, `back = ''`. `id` is kept if that person is in `room`, else cleared so `render` picks the first child of the class (`:163`). Then `App.showTab('person')`. Previous / Next walk the class (existing). | `room` only. The night does not change a sign-off date (non-goal). |
| **Print preview** | New `App.openClassPrint(room)` in `app.js` beside `App.showReport` (`:1294`): `showTab('reports')`, then the existing adapter `App.locationViews.reports.open({ report, room })`, and `psAuto = false`, `psAll = false` so the class counts as chosen (`:1054`, `:1295`). `report` is `progressSheets`, or `attendance` (Attendance sheets per room) for a Puggles class, which has no progress sheets (`:1176`). See [burnclouds] D1 for the Class binder alternative. | `room`. The adapter returns "class" as skipped when the class is not offered; that case is handled in 6. |

Each step goes through `App.showTab`, so a held draft is settled first (`app.js:480`). If the leader chooses to stay, the step stops and `myClass` is unchanged.

---

## 5. States (d)

The bar's state words, in plain language. "Today" is `App.today()`.

- **Tonight** (`date === today`): `tonight`. Nothing else.
- **Past night** (`date < today`, including the day after a club night): `past night: marks are for Wed 11/11, not today. A sign-off's Today button still puts today's date.` Reason: the day-after case is common (entering paper the next morning), and the leader must not think the marks or sign-offs are going to today.
- **Ahead** (`date > today`, reached by stepping the Attendance night forward): `this night is still ahead: nothing is usually entered yet.` Attendance is not blocked (it is not blocked today), it is only labelled.
- **Cancelled or No club** (`date === ''` after 4.1 or a mid-flow cancel): `Wed 11/11 is cancelled (<reason>)` or `Wed 11/11 has no club`. The Attendance step is disabled with that text as its title. Sign-offs and Print preview work.
- **Nothing entered yet** (any open night with `entered(date)` false): ` · nothing entered yet for this night`. Same rule as the existing count line (`app-season.js:491`).

---

## 6. Failure handling (e)

- **The class is not in the open file.** At `open(room)` the class must be in the current list, else nothing is kept and the strip says `That class is not in this file.` After a Planning Center import in the same file removes the last active child of the class, `get()` reports `missing`, the bar says `Sparks 2 has no active children in this file now. Choose another class.` with a class select, and the three step buttons are disabled. The kept class is never silently swapped for another one; the Attendance tab's own fallback to the first class (`app-season.js:482`) and Person's fallback to All (`app-person.js:161`) still apply when the leader opens those tabs directly, and the bar's "This page shows …" line makes the difference visible. Print preview with a skipped class does not draw "All classes": it stays on the Reports tab with the bar's missing-class message.
- **A night with no attendance yet.** Normal. Attendance opens on that night and class; the existing count line and the bar both say nothing is entered. Sign-offs and prints do not depend on attendance.
- **The file is switched mid-flow.** Opening another file (Import, splash, Drive, merge, Start a new data file) clears `myClass` at `setSeason` / `adopt` before `App.refresh()`. The bar is gone on the next draw, the strip shows the class picker again, and a one-line `App.flash('Another file is open, so My class was cleared.', 'info')` is shown once if a context was cleared. The tab the new file opens on is decided by the existing `applyStartTab`. Answering No to "Discard unsaved changes?" keeps the old file and the context. A late click on a bar drawn before the switch calls `get()`, which returns null on the `gen` mismatch, so nothing is opened against the new file.
- **The night is cancelled mid-flow** (Calendar tab): handled in 3 and 5.
- **A held draft when stepping:** handled by `showTab` (4.3).
- **Update now with the flow open:** the page carries its existing place only; the bar does not come back (3).

---

## 7. Privacy (f)

- **Held in memory:** exactly `{ date, room, gen }`: a club-night date, a class name and an integer. No person ID, no name, no row index.
- **Not held anywhere else:** not in localStorage (including `awana.settings`, `app.js:17`), sessionStorage (including the Update-now handoff, `app-update.js:55-61`), IndexedDB, the URL, the data file (`Season.toJson`), History, Undo, `App.places`, the Recent places list (`app-trail.js`), the Bug location codes or flag trails. The Person tab's existing `ui.id` (which child is open) is unchanged by N85 and stays in page memory as today.
- **On screen and in the DOM:** the bar and strip show a class name and a date only. No `data-` attribute added by N85 carries a person ID. The bar is `noprint`, so it never reaches a PDF.
- **Class names** come from the roster's room field. They are already shown on every tab and printed on reports. N85 does not log, send or store them.

---

## 8. Acceptance criteria (g)

1. On a club night (`App.today()` = a TEST calendar night) the strip shows the existing counts and Go buttons with unchanged text, plus a My class picker and an **Open my class** button.
2. Choosing a class and pressing **Open my class** opens Attendance on that night and class, and shows the bar with that class, that night and `tonight`.
3. From the bar, **Sign-offs** opens Person > Progress filtered to that class, on its first child; **Print preview** opens Reports on Progress sheets for that class (Attendance sheets for a Puggles class) with `#oRoomSel` set to the class; **Attendance** returns to the same night and class.
4. Back on To do, the strip shows **Open my class (<class>)**; one press reopens Attendance on that class.
5. Changing the class on any of the three pickers to a specific class moves the kept class; changing the Attendance night moves the kept night; "All" leaves the class as it was.
6. **Cancelled night:** with today's TEST calendar row set to Cancelled (`Calendar.setState(row, 'cancelled', 'TEST reason')`), the strip shows "no club tonight (Cancelled: TEST reason)", no counts, and **Open my class** goes to Sign-offs; the bar's Attendance button is disabled and says the night is cancelled. With the row set to No club (`planned`), the same with "(No club)".
7. **Cancelled mid-flow:** cancelling the kept night on the Calendar tab drops the night, keeps the class, and the bar shows the cancelled state.
8. **Historical night:** with `App.today()` the day after a club night, the bar says `past night` and names the night; a mark set during the flow is stored on that night (`App.season.attendance[NIGHT]`), not on today. Stepping the Attendance night back one more night gives the same past state for that night.
9. **Future night:** stepping the Attendance night after today gives the `ahead` state.
10. **Switching files:** with the flow open on Attendance, opening another TEST file (a variant with the class renamed) clears the context: the bar is gone on every tab, `App.myClass.get()` is null, the strip offers the picker again, and the new file's classes are listed. A same-file refresh (`App.openSeason(text, { refresh: true })`) keeps the context. Answering No to "Discard unsaved changes?" keeps it.
11. **Missing class:** after removing the class's active children in the same file, the bar says the class has no active children and the step buttons are disabled; no step opens another class.
12. **Nothing persistent:** after the whole flow, `localStorage` and `sessionStorage` key sets and values are the same as before, `location.href` is unchanged, `App.snapshotJson()` is identical, History length is unchanged and `App.dirty()` is false (when no mark was made).
13. `App.myClass.get()` has exactly the keys `date`, `room`, `gen` plus the derived `state`, `entered`, `missing`; no value equals any person ID in `App.master.people`.
14. The bar is not in print output: with print media emulated on Reports, `#myClassBar` is not displayed, and the Progress sheets PDF page count for the class equals the count without the flow.
15. `App.tonight()` returns the same object as before N85 on the TEST night, the day after, two days after and a cancelled night (`null`). The existing `todo-tonight-browser.test.js` and `start-tab-browser.test.js` pass unchanged.
16. On a phone width (390px) the strip control and the bar buttons are at least 44px high and the page has no horizontal scroll.
17. No page errors during any test above.

---

## 9. Test plan (h)

- **Node (pure logic):** `Calendar.tonightState(rows, today)` for: a meeting night today; the day after; two days after (`null`); cancelled with a reason; No club (`planned`); an Event row (`null`); a closed row with `Recorded Night = '1'` (counts as `meets`). Closest file: add a block to `dev/app/test/club-night-rule.test.js` (it already pins the club-night rule), or a new `dev/app/test/tonight-state.test.js`. Run: `cd dev/app && node test/club-night-rule.test.js`, or `sh dev/tools/run-tests.sh --node-only` from the repository root.
- **Browser (new file):** `dev/app/test/tonight-class-browser.test.js`, styled like `todo-tonight-browser.test.js` (its own `run(today, width)` that sets `App.today` before the TEST file loads, picks `NIGHT` from the middle of the TEST calendar, `assert`, one line per test). Covers criteria 1 to 14, 16 and 17. The cancelled cases edit `App.season.calendar` through `Calendar.setState` and reopen with `App.openSeason(Season.toJson(s), { refresh: true })` as `calendar-correction-browser.test.js:59-72` does. The file-switch case writes a TEST-named variant (one class renamed, built from `App.snapshotJson()`) to an `fs.mkdtempSync(os.tmpdir())` folder and opens it with `page.setInputFiles('#fileAny', …)`, answering the discard dialog with the test's dialog handler; a second case uses `App.openSeason(text)` directly.
- **Browser (regression, unchanged):** `dev/app/test/todo-tonight-browser.test.js` and `dev/app/test/start-tab-browser.test.js` (criterion 15); `dev/app/test/a11y-browser.test.js` for the new controls.
- **Commands** (from the repository root; browser tests need Playwright and must be run by burnclouds in a **normal terminal**, because the agent sandbox cannot launch Chromium):
  - `sh dev/tools/run-tests.sh tonight` (runs `todo-tonight-browser` and `tonight-class-browser`)
  - `sh dev/tools/run-tests.sh start-tab`
  - single file: `cd dev/app && NODE_PATH=<dir with playwright> node test/tonight-class-browser.test.js`
- **Full sweep:** only before a commit and only when burnclouds confirms (AGENTS.md test cadence).

---

## 10. Decisions for burnclouds (i)

- **[burnclouds] D1. Which page is "that class's print preview"?** Recommended: **Progress sheets for the class** (Attendance sheets for a Puggles class). It is the paper a leader signs from and holds no medical or emergency details. The alternative is the **Class binder** bundle for the class (`reports.js:413`: attendance sheets, emergency/medical/photos by class, volunteers, progress sheets). That is the full class print pack, but it puts medical and emergency pages one tap from the club-night strip.
- **[burnclouds] D2. Show the strip on a cancelled or No club night?** Recommended: **yes**, as in 4.1. It says no club tonight and still offers sign-offs and prints. This is the only change to To do on a day that has no strip today. The alternative is to leave To do unchanged on those days and show the cancelled state only inside the bar.
- [burnclouds, minor, default chosen] A merge from the merge screen clears My class, like a file switch. Say so if a merge should keep it.

---

## 11. Handoff to stage 2

Files to touch: `app-season.js` (context, strip data, bar, Attendance step, picker hooks, file-switch clear), `app-todo.js` (strip control and click), `app-person.js` (`App.showPersonClass`, peClass hook), `app.js` (`App.openClassPrint`, oRoomSel hook), `calendar.js` (`tonightState`), `index.html` (three bar slots, help lines under Club-night helpers at `index.html:329`), `style.css` (`.myclassbar`, `.tonightoff`). Bump each touched file's `AwanaVersions` entry. Changelog and backlog ticks belong to stage 4. Keep the shared code outside the `BEGIN PLAYTEST` / `END PLAYTEST` blocks so it reaches the live build unchanged when released.

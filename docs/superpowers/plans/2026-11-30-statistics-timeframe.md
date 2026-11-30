# Statistics time-frame filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One time-frame control (This quarter, Club year to date (default), All time) on the Statistics tab that filters every section.

**Architecture:** `Stats.compute` takes a `frame` ({from, to}) and filters the calendar it is given before anything reads it (heldNights, awards, points, teams all key off the calendar), and filters Progress sections by date. Frame dates are computed by one pure helper. The Night by night Q1–Q4 buttons are replaced by the shared control. Future-dated sign-offs and attendance get a warning in Validate.

**Tech Stack:** Plain browser JavaScript (no build step beyond `make-deploy.sh`), Node `assert`-style tests in `dev/app/test/`.

**Spec:** `database/docs/superpowers/specs/2026-11-30-statistics-timeframe-design.md`

## Global Constraints

- Work in `/home/burnclouds/projects/awana-worktrees/n-backlog-integration` on branch `playtest`; build with `sh make-deploy.sh playtest`.
- Frames are exactly `quarter`, `year`, `all`. Default is `year`.
- "Today" is the device local date (`App.today()`), as `YYYY-MM-DD`.
- A date that is not a real `YYYY-MM-DD` is never counted.
- Versions: keep `app-version` `1.51.22`; the playtest suffix is set by `make-deploy.sh`.

## Review Focus

1. A quarter with no club nights yet (before the first night, or a new file): the page must say so, not show zeros or NaN.
2. "Club year to date" with no club nights held yet: same message as today, no crash.
3. A sign-off or attendance dated after today: warned on Validate, never counted in any frame.
4. Frame switch while a person-detail link is open: the page redraws without losing the selected sub-tab.
5. "All time" on a file with carried totals: carried totals are labelled as carried; no per-night pace is shown for earlier years.

---

### Task 1: Frame helper

**Files:**
- Modify: `dev/app/stats.js` (add `frameDates` to the exported API)
- Test: `dev/app/test/stats-frame.test.js` (create)

**Interfaces:**
- Consumes: `Season.seasonStart(season)`, `Calendar.currentQuarter(rows, today)`, `Calendar.countsNight(row)`.
- Produces: `frameDates(frame: 'quarter'|'year'|'all', calendar: Row[], today: 'YYYY-MM-DD') -> { from: string|null, to: string|null, label: string }`.

- [ ] **Step 1: Write the failing test**

Test `frameDates` for: `year` → from = first counted club night of the calendar, to = today; `quarter` → from = first counted night whose Quarter equals `currentQuarter(calendar, today)`, to = today; `all` → `{from:null, to:null}`; a calendar with no counted nights → `from: null` for `year` and `quarter`; a future night in the calendar does not change `to` (to is always `today`).

- [ ] **Step 2: Run test to verify it fails**

Run: `node dev/app/test/stats-frame.test.js`
Expected: FAIL (frameDates is not defined).

- [ ] **Step 3: Implement `frameDates` in `dev/app/stats.js`**

Use `Season.seasonStart` for `year` (it already handles cancelled openings), and the quarter's first counted night for `quarter`. Labels: "This quarter", "Club year to date", "All time".

- [ ] **Step 4: Run test to verify it passes**

Run: `node dev/app/test/stats-frame.test.js`
Expected: all ok, 0 failed.

- [ ] **Step 5: Commit**

```bash
git add dev/app/stats.js dev/app/test/stats-frame.test.js
git commit -m "Statistics: frame dates helper for the time-frame filter"
```

---

### Task 2: Filter `compute` by frame

**Files:**
- Modify: `dev/app/stats.js:41` (`compute`), `dev/app/stats.js` Progress `sections` helper
- Test: `dev/app/test/stats-frame.test.js` (add cases)

**Interfaces:**
- Consumes: `frameDates` from Task 1.
- Produces: `compute({ master, season, calendar, frame })` where `frame` is `{from, to}`; `frame` absent means no filter (same as `all`).

- [ ] **Step 1: Write the failing test**

Build a season with attendance on three counted nights, two inside a frame and one before its `from`. Assert `compute` with `frame` reports `club.nights` = 2, and `compute` without `frame` reports 3. Add a Progress entry dated before `from` and assert the Sparks `sections` count excludes it.

- [ ] **Step 2: Run test to verify it fails**

Run: `node dev/app/test/stats-frame.test.js`
Expected: FAIL (nights count is 3 with frame).

- [ ] **Step 3: Implement**

At the top of `compute`, if `ctx.frame` has a `from` or `to`, replace `calendar` with the rows whose `Date` is within `[from, to]` (inclusive, `to` checked only when set). Pass the filtered calendar to every existing call. In `sections`, count only Progress dates within `[from, to]`. Do not change `Season` or `Pace` signatures.

- [ ] **Step 4: Run test to verify it passes**

Run: `node dev/app/test/stats-frame.test.js && node dev/app/test/stats.test.js && node dev/app/test/stats-nights.test.js`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add dev/app/stats.js dev/app/test/stats-frame.test.js
git commit -m "Statistics: compute filters the calendar and Progress by frame"
```

---

### Task 3: Frame control and Night by night

**Files:**
- Modify: `dev/app/app-stats.js:9` (`nightBlock`), `dev/app/app-stats.js:82` (`build`), `dev/app/app-stats.js:122` (`render`)
- Test: `dev/app/test/stats-nights-browser.test.js` (update Q1–Q4 expectations)

**Interfaces:**
- Consumes: `frameDates`, `compute({..., frame})` from Tasks 1–2.
- Produces: a module variable `frameKey` ('quarter'|'year'|'all', default 'year') and buttons `data-frame="quarter|year|all"` inside `#statsWrap`.

- [ ] **Step 1: Update the browser test expectations**

Replace the Q1–Q4 button expectations with the three frame buttons; assert the default `aria-pressed="true"` is on "Club year to date".

- [ ] **Step 2: Run test to verify it fails**

Browser tests are skipped in `--node-only` CI; run with Playwright locally: `node dev/app/test/stats-nights-browser.test.js`
Expected: FAIL (no `data-frame` buttons).

- [ ] **Step 3: Implement**

Add the control above the sub-tabs in `render`, with the same button markup as `statsubs`. Clicking a frame button sets `frameKey` and redraws. `build` passes `frame: frameDates(frameKey, App.calendar, App.today())` to `compute`. `nightBlock` drops its span buttons and uses the shared frame; keep "Night by night: children and adults" with the frame label.

- [ ] **Step 4: Run test to verify it passes**

Run the browser test as in Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add dev/app/app-stats.js dev/app/test/stats-nights-browser.test.js
git commit -m "Statistics: one time-frame control; Night by night follows it"
```

---

### Task 4: Future-date warning on Validate

**Files:**
- Modify: `dev/app/validate.js` (near the Calendar checks around line 382)
- Test: `dev/app/test/validate.test.js` (add case)

**Interfaces:**
- Consumes: `App.today()` equivalent passed into validate (use the same `today` the validator already receives, or `new Date()` local date if none).
- Produces: a `warn(...)` line for each sign-off or attendance mark dated after today.

- [ ] **Step 1: Write the failing test**

Build a season with one attendance mark and one Progress sign-off dated tomorrow; assert the validator returns a warning containing the date.

- [ ] **Step 2: Run test to verify it fails**

Run: `node dev/app/test/validate.test.js`
Expected: FAIL (no warning).

- [ ] **Step 3: Implement**

Add the check beside the existing calendar checks. Warn, do not error: the file stays valid.

- [ ] **Step 4: Run test to verify it passes**

Run: `node dev/app/test/validate.test.js`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add dev/app/validate.js dev/app/test/validate.test.js
git commit -m "Validate: warn on sign-offs and attendance dated after today"
```

---

### Task 5: Build and verify playtest

**Files:**
- Modify: `dev/app/index.html` (build stamp only if the release id must change; the playtest suffix is set in `make-deploy.sh`)

- [ ] **Step 1: Run the targeted tests**

Run: `for f in stats-frame stats stats-nights pace validate versions; do node dev/app/test/$f.test.js 2>&1 | tail -1; done`
Expected: each prints `0 failed`.

- [ ] **Step 2: Build**

Run: `sh make-deploy.sh playtest`
Expected: exit 0 and `app-version` `1.51.22-playtest.6` (or the next number agreed with the user).

- [ ] **Step 3: Browser check**

Open the built playtest locally, open a demo club, switch the three frames and confirm the Night by night heading and counts change. Confirm no column width shift (N92).

- [ ] **Step 4: Commit**

```bash
git add deploy/playtest make-deploy.sh dev/app
git commit -m "1.51.22-playtest.6: Statistics time-frame filter"
```

---

## Self-review

- Spec coverage: frames (Task 1, 3), default year (Task 3), all time shows carried totals only as the file holds them (Task 2 leaves carried awards and totals as they are), future warning (Task 4). Covered.
- Types: `frameDates` returns `{from, to, label}` everywhere; `compute` takes `frame` as `{from, to}`. Consistent.
- Review Focus items 1, 2, 3 have tests (Tasks 1, 4); items 4 and 5 are checked in Task 5 Step 3 and need a dedicated check for the carried-totals label.

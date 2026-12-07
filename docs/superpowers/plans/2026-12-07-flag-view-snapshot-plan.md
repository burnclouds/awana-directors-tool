# Flag view snapshot: spec

Date: 2026-12-07. Status: spec for review; no code changed yet.
Related: N20 (flag anything), the N20-7 / N20-9 / N20-10 checks in `dev/app/test/flag-spot-browser.test.js`.

## Goal

A flag stores enough information to reopen the exact view it was set in and to find the element it was set on. A flag set under one filter, sort order, book or date must not appear, or point at a different row, when the view is different.

## Current state (what a flag keeps today)

- Set in `dev/app/app-flagmode.js`: `scopeNow()` (line 43) records `kid`, `sub`, `book` (Progress only), `date` (Attendance, Awards, Games), `room` (Attendance).
- Element location: `trail` (tab, nearest heading, row name, element label), `rowIndex` (position among rows with the same name), `kid` when the row is a child.
- Matching: `FlagTrail.find` (`dev/app/flagtrail.js:20`) and `scopeOk` (line 29). `scopeOk` skips any field the flag does not have, so older flags match loosely.
- Not kept: role filter, Show and Status filters, search text, sort key and direction, quarter and group where they are not in the scope, column choices, and the selected book on tabs other than Progress.

## Requirements

1. **Full view snapshot.** Every new flag stores a `view` object: the tab, the sub-tab, and the value of every control on that tab that changes which rows or values are shown. The list of controls is built per tab from an inventory (step 1 below), not guessed.
2. **Stable row identity.** A flag on a row stores the row's stable key: the child's UUID (`uuid` in the data, already used by `app-flagmode.js:197`) when the row is a child, otherwise a stable key from the row's data. Row position is kept only as a tie-breaker, not as the identity.
3. **Element location.** The flag stores the column (or element) key, plus the trail as a readable fallback.
4. **Matching for new flags.** A new flag shows, and Go lands on it, only when the current view equals its stored `view` on every recorded field and its row key is present. If the view differs, the flag is not shown on that view. It is not moved or re-attached.
5. **Legacy flags unchanged.** A flag with no `view` keeps today's matching rules (`scopeOk` and `find`), so N20-9 and N20-10 keep passing. No migration of existing flags.
6. **No status in the flag.** A flag does not store book status (not started, started, done, review). Status is derived from progress when shown. Only the inputs that define the view are stored.
7. **Data file.** New fields are optional and added to existing flag records. Confirm before implementation that this does not require a data-file format change (README: "Never change the data-file format version for this").

## Steps

1. **Inventory (no code change).** For each tab that can hold a flag (Person, Roster, Attendance, Awards, Games, Uniforms, Reports, Calendar, Validate), list every control that changes what rows or values are visible, with its element id and default value. Output a table in this spec, with the file and line for each control.
2. **Capture.** Extend `scopeNow()` to read the inventory table and store the `view` object. Keep the existing fields for compatibility.
3. **Row key.** Store the child UUID or a data key in `infoOf()`; keep `rowIndex` as tie-breaker only.
4. **Match.** Add a `viewEqual(stored.view, current)` rule used only when `stored.view` exists; legacy path unchanged.
5. **Go.** On Go, restore the view from `stored.view` (tab, sub, book, filters) before locating the element.

## Acceptance tests

- Existing N20-7, N20-8, N20-9, N20-10 and N20-11 still pass unchanged.
- New: flag set with Show = Clubbers only does not appear after switching Show to Everyone, and appears again when switched back.
- New: flag set with a sort order, re-sorted, still lands on the same child's row.
- New: Go restores the stored filters, sub-tab and book before opening the element.
- New: a flag set with a filter that hides its child does not appear on another child's sheet.
- Node tests for `viewEqual` and the row key rules in `dev/app/test/flag-*.test.js`.

## Out of scope

- Migrating or rewriting existing flags.
- Storing book status or any progress value in a flag.
- The award and phone test failures (separate tasks; the flag test N20-9 setup is handled after this spec is approved).

## Open decisions for review

- Confirm the inventory covers every tab that can hold a flag.
- Confirm UUID as the row key for child rows, and the stable key choice for non-child rows.
- Confirm the data-file question in requirement 7.

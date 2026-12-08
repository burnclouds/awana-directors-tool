# Spec: award box under the last part of a split Silver/Gold block, and dark-mode earned Blue Jewel

Date: 2026-12-08. Owner: Mike. Files: `dev/app/app-season.js` (renderer), `dev/app/style.css` (dark mode).

## Scope

1. **Split extra-credit award boxes (T&T).** On a T&T Progress sheet, a Silver or Gold block (for example Silver 1 = sections 1.1 to 1.5) is drawn as one row under each emblem it crosses. Silver 1 crosses Blue Emblem 1 (1.1 to 1.3) and Red Emblem 1 (1.4 to 1.6). Today each row draws the award's Given / Announced / Hold box, so the award appears twice.
   - Expected: the award box is drawn only under the row that holds the block's last section (1.5 for Silver 1). Earlier rows still show their sign-off dates and their check mark is unchanged.
   - Unchanged: the block's check mark and the earned rule use all of the block's sections (1.1 to 1.5). An award is not earned, and the box does not read as complete, until every section is signed off.
   - Applies to every Silver and Gold extra-credit row (Units 1 to 4). Gold 1 changes too; this is intended unless the owner narrows it to Silver.
2. **Dark mode, earned Blue Jewel.** An earned Sparks slot (`.pcell.jearned`) has light green text on a light green background in dark mode. Expected: dark-mode green background (`--okbg`) with green text (`--okfg`) and border.

## Acceptance criteria

- A T&T sheet with Silver 1 and the 1.1 to 1.5 sections:
  - With 1.1 blank and 1.4, 1.5 signed: the award box shows only under the 1.4 to 1.6 row, and the block is not complete (no ✓, no earned).
  - With all five signed: the box is under the 1.4 to 1.6 row, the block shows ✓, and the award is earned.
- Blue Emblem 1 row still shows 1.1 to 1.3 date boxes and its own emblem award box.
- Dark color scheme: an earned Sparks Blue Jewel cell has the dark green background and readable green text. Light scheme unchanged.

## Test plan

- Browser test (Playwright), new file `dev/app/test/tnt-silver-box-browser.test.js`: the T&T box placement cases above.
- Browser test, extend `dev/app/test/bluejewel-earned-look-browser.test.js` or add a sibling: computed colors of `.pcell.jearned` under `colorScheme: 'dark'` and `'light'`.
- Run only those files while working. The full suite runs only before a commit, after the owner confirms.

## Out of scope

- Changing the catalog, the earning rule, or `Season` logic.
- Publishing to `deploy/`.
- Pushing.

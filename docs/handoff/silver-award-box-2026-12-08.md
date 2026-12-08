# Silver award box and dark-mode Blue Jewel (2026-12-08)

- Item: T&T award boxes under the last part of a split block; dark-mode earned Blue Jewel; one sticky Person header (owner corrections, 2026-12-08).
- Branch and worktree: `public` / `database` (commit c64ea39).
- Earlier notes: none; first handoff for this item. Spec: `docs/superpowers/plans/2026-12-08-silver-award-box.md`.

## Changes in the working tree (made by Claude, before the Codex handoff)

- `dev/app/app-season.js` (AwanaVersions 1.99.17 to 1.99.18): in `tntSection` / `renderRow`, the award box is drawn only when the row holds the block's last section (`lastPart`). Check mark and earned rule unchanged.
- `dev/app/style.css`: dark-mode override for `.pcell.jearned` near the top of the file, using `--okbg` / `--okfg`.

## Checkpoints

- 2026-12-08: spec and handoff written. Next: Codex (gpt-6.2-sol, medium) writes the tests in the spec and runs the closest ones. Claude reviews the diff before commit. Commit only on owner request. Full suite before commit needs owner confirmation.
- 2026-12-08: Implemented the tests for `docs/superpowers/plans/2026-12-08-silver-award-box.md` in the supplied working tree on `public` at `81408dc`. The handoff had named `main`. No checkpoint commit was requested. `dev/app/test/tnt-silver-whole-unit-browser.test.js` expects one Silver 2 box across both parts. `dev/app/test/tnt-extra-credit-browser.test.js` checks award box placement under Green and Yellow Emblem 1. The new `dev/app/test/tnt-silver-box-browser.test.js` checks Silver 1 sign-offs, box placement, and earning. `dev/app/test/bluejewel-earned-look-browser.test.js` checks computed background, border, and label colors in both schemes.
  - The `tnt` filter reported 0 passed, 3 failed, 0 skipped. The `bluejewel-earned` filter reported 0 passed, 1 failed, 0 skipped. Playwright resolved through `NODE_PATH`, but each test failed during setup with `Error: listen EPERM: operation not permitted 0.0.0.0`. The four test files passed `node --check`. The full suite was not run.
  - `dev/app/style.css` has a later `.pcell.jearned` rule with the same specificity that overrides the dark background and border. Next, review that cascade and run the two filters in an environment that permits local HTTP and Chromium. The owner still needs to confirm the scope for Gold and Units 2–4.
  Codex usage, 2026-12-08 15:05 EST: five-hour window and weekly usage unavailable. No `/status` reading or reset times supplied.

## Codex usage

The latest reading is recorded with the checkpoint above.

## Open decisions

- Gold 1 and Units 2 to 4 follow the same rule. Confirm with the owner that this is intended.
- Review the dark-mode cascade finding and verify computed colors in Chromium.
- 2026-12-08 (Claude, after Codex): Codex's tests were written but could not start a server in its sandbox. Fixed the dark-mode cascade (style.css: `:root .pcell.jearned` beats the light rule at line ~599). Fixed a strict locator in tnt-silver-box-browser.test.js (`data-gblock` also matches the no-date checkbox; now `input[type=date][data-gaward]`). Ran with NODE_PATH=/home/burnclouds/awana-test-tools/node_modules and the pw-dialog-compat flag: bluejewel-earned 1 file ok (2 checks incl. dark/light colors), tnt 2 files ok (tnt-extra-credit 3 passed, tnt-silver-whole-unit 1 passed), tnt-silver-box 1 passed. Full suite NOT run (needs owner confirmation). Not committed. Branch is `public` (handoff said `main`); not switched.
- 2026-12-08 (owner request): Person tab on wide screens. Removed the second name row on the Progress sheet (`renderProgress` no longer writes `h2.pstick`; its CSS rule is gone). The name and the sub-tabs (Progress, Attendance, Awards, Registration) now sit with the search bar in one sticky block (`.personTop` wrapper in index.html, pinned by the wide-screen rule in style.css). Removed the 12px top padding of the section on wide screens (the gap above the search bar). app-season.js 1.99.19. Tests: person-name-sticky (test now checks the pinned block at the top of `main`), pinned-person-bar, person-sheets, person-default-sub all pass. Full suite NOT run (owner: only before publish). Not committed. Branch: `public` (main is 10 commits behind it; switching needs a decision).

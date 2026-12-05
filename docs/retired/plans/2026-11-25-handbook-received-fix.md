# Handbooks by book: count a received book when there is no handbook assignment (brief for Sol)

**Bug:** the "Handbooks by book" report (`dev/app/reports-season.js` about lines 282–287) lists a Cubbies or T&T child as "No book yet" when the child has a received date for a book (`received[id][book]`, shown on the Progress sheet) but no handbook assignment. `Season.childBook` (`dev/app/season.js` about line 538) and `Season.handbookCounts` (about line 1248) read only the handbook string for these groups. Sparks already uses received dates.

**Version:** this ships as **1.51.21b**. Append the fix to the existing unreleased 1.51.21b entry in `CHANGELOG.md`. Bump the first-line registration in `season.js` from 1.74.4 to 1.74.5 and in `reports-season.js` from 1.37.2 to 1.37.3.

**Roles:** GPT Sol (Low) implements. Do not commit, push or publish. Do not run the browser suite. Run only the Node tests named below. Report pass/fail counts and `git status --short`.

## Required

1. In `season.js`, add a private helper `receivedBookForGroup(s, id, group)` beside `childBook`, enabled only for `Cubbies` and `T&T`. Walk the configured books of that group, keep books with a truthy `receivedOf(s, id, code)`, and choose the latest dated receipt (use `receivedShown`). A "received, no date" tick ranks below every dated receipt. For ties, take the first book in configured order.
2. Give `childBook` an optional third argument `group`. For Cubbies and T&T, when the parsed handbook has no assigned code, try the helper before `sparksCurrent` and the year-book guess. An explicit assignment always wins. Two-argument callers keep their current behaviour.
3. Give `handbookCounts` the same optional group. When the assignment code is absent, use the same helper. Keep Sparks and Puggles unchanged.
4. In `reports-season.js`, pass the loop's group to both `handbookCounts` and `childBook`. Keep `receivedOf` as the last check for "no date received."
5. Do not change Attendance, To do, Progress, Blue Jewels, or review behaviour. The new group argument is used only by this report.

## Tests (invented data only)

- `dev/app/test/handbooks-nobook.test.js`: add an invented Cubbies child and an invented T&T child, each with a receipt and no handbook assignment. With the report's options off and on, the named book is counted in the right group. With the list on, the child is absent from the missing list. Add a bookless child (listed "No book yet") and an assigned-but-undated child (listed "no date received" for their own book).
- `dev/app/test/books-complete.test.js`: latest date wins; a dated receipt beats a tick; a tick alone counts; ties resolve in configured order; a cleared receipt does not count; wrong-group or unknown keys are ignored; explicit assignment wins; historical Sparks records do not mask a Cubbies or T&T receipt. Keep the existing Sparks, review, jewel and All Together cases unchanged.
- Run both files directly with Node, then `sh dev/tools/run-tests.sh --node-only`.

## Release steps (not in this run)

Regenerate `version-history.html` with `node dev/tools/changelog-html.js version-history.html`, run `sh make-deploy.sh`, and check the `deploy/` diff.

## Report back

Files changed with line ranges, test names with pass/fail counts, `git status --short`. Do not commit.

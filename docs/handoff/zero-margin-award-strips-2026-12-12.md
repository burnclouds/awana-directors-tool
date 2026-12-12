# Zero-margin award strips

- Item: Zero-margin option for hand-out award strips (0 in strip margin on Letter).
- Branch and worktree: `main` / `database`, shipped in 1.51.28k (commit `84315a9`); physical print check still open.
- Earlier notes: plan at `/tmp/claude-1000/picker/strip-plan.md` (session scratch, may be gone).

## 2026-12-12 checkpoint

- Plan `/tmp/claude-1000/picker/strip-plan.md`. Working tree on `main` at `8f4340d`, with no checkpoint commit per the owner.
- `dev/app/index.html` adds `0 in` to the strip margin selector. `app-reports.js` applies the custom size to standalone and bundled strips, including when the first selected page changes. `reports-season.js` defines the 10.5 × 8 in page and 7.75 in row capacity. The centered grid uses three 3.3 in strips.
- `award-strips-paper.test.js` passed both tests. Node spot checks matched 219 positive-margin page rules against HEAD and passed three zero-margin page-rule cases and four pagination cases using the TEST fixture.
- `report-options-update-browser.test.js` was blocked at Chromium launch. `award-strips-layout-browser.test.js` was blocked at local server startup. Neither reached its assertions. The sandbox escalation request failed. The full suite and deployment were skipped.
- Next checkpoint needs the two targeted browser runs and one Chrome print at 100% on plain Letter paper to check physical placement. The 10.5 × 8 in box leaves 0.25 in at each edge if Chrome centers it.

Codex usage, 2026-12-12 14:30 EST: unavailable, including reset times.

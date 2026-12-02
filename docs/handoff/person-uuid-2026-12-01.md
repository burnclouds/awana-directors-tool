# Deterministic person UUIDs

- Item: person UUIDs (N93 prerequisite; supports N97 location codes)
- Branch and worktree: `playtest` / `n-backlog-integration`
- Earlier notes: see the plan linked below.

- Plan: [Deterministic person UUIDs](../superpowers/plans/2026-12-01-person-uuid.md).

### 2026-12-01 13:17 EST checkpoint

- Branch and checkpoint commit: `playtest` at `204a439`. Changes are uncommitted.
- Changes: `dev/app/season.js` generates missing UUIDs from the UTF-8 roster key and a fixed namespace before the History snapshot. Stored UUIDs are preserved. `person-uuid.test.js` covers repeat opens, copies, distinct keys, reference UUIDs, and preservation. Updated the data format, changelog, and app stamps.
- Tests passed: person-uuid 4/4, season 76/76, datamerge 42/42, compact-file 8/8, data-format-doc 11/11, contact-lists 6/6, versions 5/5, readable-copy 13/13, location-registry 4/4, location-code 7/7.
- Tests blocked: location-row-browser and search-location-browser could not bind a local port. bug-button-browser could not launch Chromium. The full suite was outside scope.
- Open decisions: None.
- Next step: Run the three browser tests where local listeners and Chromium are available. Verify the changed-UUID check reports the spot unavailable and leaves no highlight.
- Codex usage, 2026-12-01 13:17 EST: Weekly reading and reset unavailable. Any applicable five-hour reading and reset unavailable.

### 2026-12-01 13:40 EST checkpoint

- Branch and checkpoint commit: `playtest` at `1b3f476`, with uncommitted changes in `n-backlog-integration`.
- Plan: [Keyed person UUIDs](../superpowers/plans/2026-12-01-person-uuid.md).
- Changes: `season.js` derives missing UUIDs with HMAC-SHA-1 and a random 32-byte file secret. The upgrade preserves stored UUIDs and the secret stays out of History and merge diffs. `datamerge.js` retains the open file's UUID for shared people. Added secret validation, updated the data format and changelog, and bumped the source app stamp to `1.51.22e`.
- Node tests passed: person-uuid 6, datamerge 43, season 76, compact-file 8, data-format-doc 11, contact-lists 6, versions 5, readable-copy 13, location-registry 4, location-code 7, validate 63.
- Browser tests blocked before assertions: location-row-browser and search-location-browser hit sandbox `listen EPERM`. Chromium for bug-button-browser hit `Operation not permitted` during launch. The full sweep was outside scope.
- Open decisions: None. Next step: Run the three targeted browser tests in an environment that supports local listeners and Chromium, then review the diff.
- Codex usage, 2026-12-01 13:40 EST: Weekly reading and reset unavailable. Any applicable five-hour reading and reset unavailable.

### 2026-12-01 checkpoint (after the sweep fixes)

- Branch and checkpoint commit: `playtest` at `f95dc5d`. Changes below are uncommitted (owner asked not to commit or push yet).
- Committed earlier today on `playtest`: `1b3f476` (N97 codes, deterministic UUIDs), `abf6a0e` (keyed UUIDs), `aa3818c` (merge identity, sweep fixes), `4420fca` (calendar review, Planning Center capture time), `f95dc5d` (calendar review keeps first-parse UUIDs). `abf6a0e` is pushed; the rest are local only.
- Uncommitted changes:
  - `dev/app/season.js`: a person's `uuid` is left out of History diffs, like `config.uuidSecret`, so undo and redo do not leave a replay mismatch.
  - `dev/app/test/pc-capture-browser.test.js`: the shared import helper closes the in-page import summary, and the two tests that open a saved file dismiss the "Discard unsaved changes?" prompt the app now shows.
- Model: the fixes were written by Claude, not Codex Sol, which AGENTS.md says should implement. Sol will take the next code change.
- Tests passed on the current tree: pc-capture-browser 9/9; season 76, compact-file 8, datamerge 43, merge 9, team-history 15, person-uuid 6, validate 63; drive-inplace 33, drive-autosave 23, drive-browser 13; location-row 8, search-location 7, bug-button 12, cover-packet 13.
- Each test file in the last sweep failed alone, or passes now. The full sweep has not been run since. Not run: flag-anything (two failures match the committed baseline).
- Names check: `check-docs-for-names.js` on `awana-2026-27-20261130-113341.json`, clean, 738 tracked files.
- Open decisions: none for this task. Owner said: no sweep, no commit, no push for now.
- Next step: when the owner asks, commit the two uncommitted files, run the full sweep, and then decide the push. Sol takes any further code change.
- Codex usage, 2026-12-01: weekly reading and reset unavailable. Five-hour reading not applicable.

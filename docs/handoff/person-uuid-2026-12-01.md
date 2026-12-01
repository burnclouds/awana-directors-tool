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

# Playtest build letters

- Item: playtest version letters (owner decision: letter suffix, so 1.51.29d).
- Branch and worktree: `public` / `database`, base `f47f51f`.
- Earlier notes: none.

## 2026-12-05 checkpoint

- The owner approved a single lowercase letter for each playtest build suffix. The working tree is on `public` at base `f47f51f`. The changes are uncommitted.
- `make-deploy.sh` joins `app-candidate` and `app-candidate-build` directly. `dev/app/index.html` now selects `1.51.29d` for playtest. Updated the release-consistency check, both builder test files that assumed numeric suffixes, and the current version guidance in the README, backlog, and changelog.
- Strict live release consistency passed 3 checks. Non-strict playtest passed 2 checks and reported the expected deploy page mismatch between `1.51.29-playtest.4` and `1.51.29d`. Versions passed 5 checks and docs-in-step passed 11. Shell and builder test syntax checks passed. Builder tests and the full suite were skipped because this checkpoint excludes builds and the full sweep.
- The orchestrator will build playtest and verify `deploy/playtest/app/index.html` reports `1.51.29d` and `deploy/playtest/app/sw.js` stamps `1.51.29d+2026-12-05` for the current source build date. Then run strict playtest release consistency. Deploy output was untouched at this checkpoint.

Codex usage, 2026-12-05 16:56 EST: weekly usage and reset unavailable (`/status` unavailable).

## Closed 2026-12-05

- Closed by the owner on 2026-12-05. Index row moved to Closed in docs/handoff.md.

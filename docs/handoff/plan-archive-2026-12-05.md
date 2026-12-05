# Finished plan archive

- Item: Archive finished plans with no tracked references to their filenames.
- Branch and worktree: `public` / `database`
- Earlier notes: [Documentation map](../README.md) and [archive index](../retired/plans/README.md).

### 2026-12-05 16:59 EST checkpoint

- Branch and checkpoint commit: `public` at `ad5a2f2`. Working-tree changes await review. The repository index is read-only in this session, so `git mv` used a temporary index.
- Changes: Reviewed all 71 plans against the handoff index, backlog records and changelog. Moved 16 with documented closure and no external tracked filename references. Updated the documentation map and archive index and repaired the relative master-plan link in the moved N90 implementation plan.
- Plans left in place: Five cover open work, including the cleanup audit pending review. Another 48 have tracked filename references. Closure is unclear for the club-night times plan and the N73 validator plan.
- Evidence: N1, N4 and the release-prep items are checked off in the retired backlog. N3, N88 and N90 are under Closed in the handoff index. The changelog records the handbook receipt fix in 1.51.21b and the three December 3 fixes in 1.51.25.
- Tests run and skipped: `docs-in-step` passed 11, `backlog-open-items` passed 7, and `backlog-html` passed. `handoff-dir` passed 5 and failed 1 because the existing playtest build letters handoff lacks Item metadata. A clean HEAD export reproduced that result. Archive links and rename checks passed. The full suite was skipped.
- Open decisions: The two unclear closures need task evidence before archival.
- Next step: Review the archive index and the working-tree renames.

Codex usage, 2026-12-05 16:59 EST: Weekly usage and reset unavailable.

## Closed 2026-12-05

- Closed by the owner on 2026-12-05. Index row moved to Closed in docs/handoff.md.

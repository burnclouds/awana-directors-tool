# Handoff index

Use one handoff file in `handoff/` per task. Name it `<ID>-<YYYY-MM-DD>.md` using the task ID or a short lowercase slug and the creation date. Append dated checkpoints in the task file and update its index row when its state changes.

## Open

| Task | Branch and worktree | Stage | State |
|---|---|---|---|
| [N3 Club calendar](handoff/N3-2026-11-28.md) | `playtest` / `n-backlog-integration` | Paused since 2026-11-18 | paused |
| [N68 Pace thresholds](handoff/N68-2026-11-28.md) | `playtest` / `n-backlog-integration` | Awaiting review after sign-off history collection | active |
| [Deterministic person UUIDs](handoff/person-uuid-2026-12-01.md) | `playtest` / `n-backlog-integration` | Implemented; fixes in the 2026-12-01 checkpoint are uncommitted; sweep not run | active |
| [N70 Shareable bug location code](handoff/N70-2026-11-28.md) | `playtest` / `n-backlog-integration` | Deferred for planning | paused |
| [N71 Planning Center roster updates](handoff/N71-2026-11-28.md) | `playtest` / `n-backlog-integration` | Planned | active |
| [N72 Planning Center Check-Ins and sign-offs](handoff/N72-2026-11-28.md) | `playtest` / `n-backlog-integration` | Planned | active |
| [N74 Explicit deployment channel](handoff/N74-2026-11-28.md) | `playtest` / `n-backlog-integration` | Builder and callers implemented 2026-11-25 | active |
| [N84 Report controller extraction](handoff/N84-2026-11-28.md) | `playtest` / `n-backlog-integration` | Stage 4 browser verification blocked by sandbox startup errors | active |
| [N91 Volunteer list by assignment or group](handoff/N91-2026-11-28.md) | `playtest` / `n-backlog-integration` | Closed 2026-12-01; 2026-12-02 options built (email column, inactive included); commit pending | closed |
| [N92 Statistics column widths](handoff/N92-2026-12-01.md) | `playtest` / `n-backlog-integration` | Browser case added; verification blocked by browser startup | active |

## Closed

- N88 Attendance follow-up. Implemented for 1.51.22 in the working tree at `889d31c`. The prior checkpoint recorded 8 attendance follow-up and 5 version checks passing. Browser verification and independent review were pending. [Earlier handoff](retired/handoff-full-2026-11-27.md)
- N90 Handoff directory. Cutover for 1.51.22 in the working tree at `889d31c`. Cutover checks passed with 7 documentation checks and 14 builder channel checks, including the detached-record case. Other tests were skipped. [Earlier handoff](retired/handoff-full-2026-11-27.md)
- N79 runner classification, N89 demo assets, N86 save receipt, N85 Tonight and My class, N87 substitute packet, T4 marker promotion, B3 and other release checkpoints. [Frozen handoff](retired/handoff-full-2026-11-27.md#n79-runner-classification-2026-11-26)
- N80 candidate builder. Implementation is recorded in the [frozen N80 checkpoint](retired/handoff-full-2026-11-27.md#n80-candidate-build-2026-11-26), which also records the pending browser check and deployment documentation follow-up.

## Earlier notes

[Frozen handoff through the deployment transaction test split](retired/handoff-full-2026-11-27.md)

### Names check

- 2026-11-29 01:57 UTC, HEAD d1727e3, checkpoint A, mode default, scope tracked+staged+untracked, 394 name patterns, 688 tracked files, result clean.

## Detached builds
2026-11-29 detached build: channel=live sha=1a27282685ca3d6438a8049ae08a5942adb852cd

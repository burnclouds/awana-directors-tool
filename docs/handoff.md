# Handoff index

Use one handoff file in `handoff/` per task. Name it `<ID>-<YYYY-MM-DD>.md` using the task ID or a short lowercase slug and the creation date. Append dated checkpoints in the task file and update its index row when its state changes.

## Open

| Task | Branch and worktree | Stage | State |
|---|---|---|---|
| [Awards bar help](handoff/awards-bar-help-2026-12-12.md) | `main` / `database` | Implemented | browser verification pending |
| [Zero-margin award strips](handoff/zero-margin-award-strips-2026-12-12.md) | `main` / `database` | Implemented | browser and printer verification pending |
| [Flag view snapshot](handoff/flag-view-snapshot-2026-12-07.md) | `public` / `database` | Spec | spec ready for review |
| [N71 Planning Center roster updates](handoff/N71-2026-11-28.md) | `main` / `database` | Partly built | blocked on access decision and OAuth app |
| [N72 Planning Center Check-Ins and sign-offs](handoff/N72-2026-11-28.md) | `main` / `database` | Partly built | blocked on N71 access and one end-to-end comparison |
| [Silver award box and dark Blue Jewel](handoff/silver-award-box-2026-12-08.md) | `public` / `database` | Tests written | browser setup blocked, dark CSS cascade needs review |
| [Cleanup audit fixes](handoff/cleanup-audit-2026-12-05.md) | `public` / `database` | Review fixes | fixes from review pending build |

## Closed

- [Two-version deployment](handoff/two-version-deployment-2026-12-04.md) closed 2026-12-05 by the owner. Live and playtest build from the same source; live 1.51.28e, playtest 1.51.29d.
- [Playtest build letters](handoff/playtest-build-letters-2026-12-05.md) closed 2026-12-05 by the owner. Playtest versions take a letter suffix (1.51.29d); built and verified.
- [Finished plan archive](handoff/plan-archive-2026-12-05.md) closed 2026-12-05 by the owner. 16 finished, unreferenced plans moved to `retired/plans/`.
- [N78 Pages permissions and deploy record](handoff/N78-2026-12-04.md) closed 2026-12-04 in 1.51.28a. Permissions scoped per job; the deploy record comes from the attempt that succeeded and is written after upload. Workflow test: 10 passed.
- [N81 Named demo fixtures](handoff/N81-2026-12-04.md) closed 2026-12-04 in 1.51.28a. One manifest and one selector decide which TEST fixtures go in the demo deployment. make-deploy test: 20 passed.
- [N82 Generated README inventories](handoff/N82-2026-12-04.md) closed 2026-12-04 in 1.51.28a. The README test list and script order are generated and checked. docs-in-step test: 11 passed.
- [N3 Club calendar](handoff/N3-2026-11-28.md) closed. Built on playtest and shipped in 1.51.22; browser checks passed 2026-11-30. Archived in `retired/BACKLOG-done-2026-12-02.md`.
- [N68 Pace thresholds](handoff/N68-2026-11-28.md) closed 2026-12-01 by the owner: thresholds kept. Archived in `retired/BACKLOG-done-2026-12-02.md`.
- [N70 Shareable bug location code](handoff/N70-2026-11-28.md) closed. Done on playtest (`4f0d169`, `aa8856c`, `5aee6a7`); bug-button browser checks passed. Archived in `retired/BACKLOG-done-2026-12-02.md`.
- [N74 Explicit deployment channel](handoff/N74-2026-11-28.md) closed 2026-12-03 by the owner. Builder and callers implemented 2026-11-25.
- [N84 Report controller extraction](handoff/N84-2026-11-28.md) closed 2026-12-03 by the owner. Stage 3 implemented for 1.51.22 on 2026-11-28.
- [T4 PLAYTEST-block classification](handoff/T4-2026-11-30.md) closed 2026-12-03 by the owner. Classification approved 2026-11-30; code committed in `37c682f`, `dbcc76e` and `c1b04af`. The handoff's "not committed" note is out of date.
- [N106–N109 Attendance volunteers, undo list, unsaved pill](handoff/N106-N109-2026-12-03.md) closed 2026-12-03. Built in 1.51.24, committed as `609df97` and archived in `retired/BACKLOG-done-2026-12-03.md`.
- [N91 Volunteer list by assignment or group](handoff/N91-2026-11-28.md) closed 2026-12-01 by the owner (archive: `retired/BACKLOG-done-2026-12-02.md`). Built on playtest: one phone per volunteer on the binder list, inactive volunteers and an optional email column.
- [N92 Statistics column widths](handoff/N92-2026-12-01.md) closed 2026-12-01. Column widths stay the same across views.
- [Deterministic person UUIDs](handoff/person-uuid-2026-12-01.md) (N93 prerequisite; supports N97 location codes). Built on playtest.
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

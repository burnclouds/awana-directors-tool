# N90 master plan: one handoff file per task

Stage 1 (Opus), 2026-11-27. Written against the `playtest` worktree at `eeb9bc7` (working tree uncommitted), with the main checkout on `public` read for comparison. Process docs only: no app code, no `deploy/` change, no data. Commits and pushes happen only on the owner's word.

**Scope decision already made:** N90 ships in 1.51.22, as proposed. This supersedes row D4 of `2026-11-27-backlog-finish-plan.md` ("adopt after 1.51.22"); see section (b.6).

**Problem.** `docs/handoff.md` is one file shared by every active task. Parallel sessions (N80, N85, N86, N87, T4, B3 on 2026-11-26/27) append to it at the same time, so notes are overwritten or interleaved and a fresh session must read 165 lines to find its own state.

**Main constraint found.** `make-deploy.sh` writes to `docs/handoff.md`. A detached build (`--allow-detached`) appends a `## Detached builds` line to that exact path inside a journalled, rollback-protected step (N74, N80). Two builder test files seed and read that path. Moving or deleting `docs/handoff.md` would break the builder's record step and its recovery journal. The recommended layout therefore keeps that path as the index (D1).

---

## (a) Every reference to `docs/handoff.md`

Line numbers are for the `playtest` worktree unless the main checkout is named. "Generic" means the text says "handoff note" without the path.

### Code and tests: read or write the file (must keep working)

| File | Lines | What it does |
|---|---|---|
| `make-deploy.sh` | 706 | `handoff=docs/handoff.md`, the record path |
| `make-deploy.sh` | 703–714 | detached mode records `docs` and handoff kind and byte length before the swap; refuses an unsafe path |
| `make-deploy.sh` | 720–725 | writes `docs_kind`, `handoff_kind`, `handoff_size` into the `awana-swap-1` journal |
| `make-deploy.sh` | 184–185, 220, 225–229 | `read_journal` reads and validates those three fields |
| `make-deploy.sh` | 248–250 | a committed detached journal requires `docs/handoff.md` to be a file |
| `make-deploy.sh` | 270–285 | `rollback_handoff` truncates `docs/handoff.md` back to its saved length, or removes it if the build created it |
| `make-deploy.sh` | 386–390 | `restore_help` prints the manual `truncate` or `rm` for `docs/handoff.md` |
| `make-deploy.sh` | 756–780 | `record_detached`: creates the file if missing; appends `## Detached builds` when it is not the last `#`/`##` heading; appends `<UTC date> detached build: channel=<c> sha=<full sha>`; line 776 prints `STOP: could not write the detached build record to docs/handoff.md` |
| `dev/app/test/make-deploy-channel.test.js` | 36–37 | template copy gets `docs/handoff.md` = `# TEST handoff` |
| `dev/app/test/make-deploy-channel.test.js` | 80 | `const handoff = 'docs/handoff.md'` |
| `dev/app/test/make-deploy-channel.test.js` | 234–256 | detached builds append exactly `## Detached builds`, blank, one line per channel |
| `dev/app/test/make-deploy-channel.test.js` | 258–266 | refused detached builds leave the file unchanged |
| `dev/app/test/make-deploy-channel.test.js` | 268–278 | F11: path replaced by a directory; asserts the STOP text naming `docs/handoff.md` |
| `dev/app/test/make-deploy-channel.test.js` | 336–358 | partial append is truncated back; shim runs `stat -c %s docs/handoff.md` |
| `dev/app/test/make-deploy.test.js` | 37–38 | template copy gets `docs/handoff.md` = `# TEST handoff` |

Checked and not affected: `dev/app/test/docs-in-step.test.js` (reads README, BACKLOG, `index.html`, `dev/app/*.js` only; but it requires every `*.test.js` to be named in README, which matters if a new test is added), `dev/app/test/dead-code.test.js`, `dev/app/test/check-docs-for-names.test.js`, `dev/tools/run-tests.sh`, `dev/tools/backlog-html.js`, every other `dev/tools/*` script, and `deploy/**/backlog.html` (0 hits). No test reads `AGENTS.md`. `.gitignore` does not ignore `docs/handoff/` or `*.md` (`git check-ignore` on a sample path returned nothing). `dev/tools/check-docs-for-names.js` scans tracked `.md` files repo-wide, and untracked ones with `--untracked`, so new handoff files are covered with no change.

### Rule text (update)

| File | Line | Text |
|---|---|---|
| `AGENTS.md` (both checkouts, same text) | 31 | "Resume from the handoff note and the files it names" (generic) |
| `AGENTS.md` | 32 | task inbox: "record the entry in the handoff note" (generic) |
| `AGENTS.md` | 33 | "Maintain one handoff note for active work: `docs/handoff.md`. Update it at every checkpoint..." |
| `AGENTS.md` | 34 | usage reading: "the handoff note records...", "plan from the handoff note", "update the handoff note" at 90% (generic) |
| `AGENTS.md` | 45 | "Record any model change in the handoff note" (generic) |
| `BACKLOG.md`, main checkout (uncommitted) | 14 | Workflow: "Record the current stage on the item's Stage line and in `docs/handoff.md`." Not yet in the worktree copy; arrives with T1 |
| `BACKLOG.md`, main checkout | 18 | Stage 3: "resume from the handoff note" (generic) |
| `BACKLOG.md`, main checkout | 68 | N76: "the handoff note still describes 1.51.16" (record of a past problem; leave) |
| `BACKLOG.md`, main checkout | 92 | the N90 entry itself (Stage line update only) |
| `README.md` | 394 | "records the successful build in `docs/handoff.md`" |
| `docs/README.md` | 5–14 | documentation map; does not list `handoff.md` today (add a row) |
| `docs/retired/README.md` | table | add a row for the frozen copy (D2) |

### Current plans (update, small)

| File | Line | Text |
|---|---|---|
| `docs/superpowers/plans/2026-11-27-backlog-finish-plan.md` (untracked) | 34 | "`docs/handoff.md` N87 sections, written, commit with N87" |
| same | 128 | release step 10: deploy record goes "in the release prep note and `docs/handoff.md`" |
| same | 147 | D4: "adopt after 1.51.22" (superseded) |
| same | 193 | risk 10: "Until N90 lands, keep one active writer per checkout" |

### Historical plans (leave unchanged; D6)

| File | Lines |
|---|---|
| `docs/superpowers/plans/2026-11-25-n74-channel-guard-master-plan.md` | 141, 206, 211, 222, 282, 313 (D-F chose `docs/handoff.md` under `Detached builds`) |
| `docs/superpowers/plans/2026-11-25-n74-channel-guard-impl-plan.md` | 15, 26–28 (generic) |
| `docs/superpowers/plans/2026-11-26-n80-candidate-build-master-plan.md` | 24, 61, 178, 210, 324, 345 |
| `docs/superpowers/plans/2026-11-26-n80-candidate-build-impl-plan.md` | 24, 42–44, 54 |
| `docs/superpowers/plans/2026-11-25-n75-names-check-impl-plan.md` | 35 (names-check record goes in `docs/handoff.md` and the release prep note) |
| main checkout `docs/superpowers/plans/2026-11-25-names-check-and-playtest-validator-master-plan.md` | 29, 167, 209, 282, 308, 339 (same D4 rule) |
| `docs/superpowers/plans/2026-11-24-n3-fix-round-3.md` | 86 (generic) |

Under D1(a) every N74 and N80 statement about the builder record stays true, because the path and section do not change. The N75 record rule moves to the release task file; AGENTS.md and the finish plan carry the new rule, and the old plans remain an accurate record of what was decided then.

### The file itself

- Worktree `docs/handoff.md`: 165 lines, tracked, last committed at `eeb9bc7`, with +50 uncommitted lines (N87 sign-off rule, T4, B3, N86 publish note, live candidate). Sections: N3 rounds 1–7, playtest channel, fixes, merge export, cancellation checkbox, N74, N79, N89, N80, N86, N85, N87, T4, B3, live candidate. No `## Detached builds` section yet. Line 99 says N80 still owes one-line `AGENTS.md` and `README.md` updates.
- Main checkout `docs/handoff.md` (`public`, from `2434e30`): 38-line template, stale (describes 1.51.16). Replaced by the playtest version when `playtest` merges into `public` (release step 5); check that merge takes the index, not the template (AC 12).

---

## (b) Layout

### b.1 Directory

`docs/handoff/` holds one file per task. `docs/handoff.md` becomes the index (D1(a)). The folder name is not `archive/`, which `.gitignore` blocks.

### b.2 File naming rule

`docs/handoff/<ID>-<YYYY-MM-DD>.md`

- `<ID>` is, in order of preference: the backlog ID as the backlog spells it (`N90`); a task ID from the current master plan (`T4`, `B3`); or, for work with neither, a short lowercase slug of letters, digits, dots and hyphens (`release-1.51.22`, `playtest-channel`).
- `<YYYY-MM-DD>` is the date the file is created. It never changes, so links stay valid. A task resumed on a later day keeps its file.
- One task, one file. If an item is reopened after it was closed, start a new file with the new date and link the old one in its header.
- Pattern: `^[A-Za-z0-9][A-Za-z0-9.-]*-\d{4}-\d{2}-\d{2}\.md$`.
- Examples: `N90-2026-11-27.md`, `T4-2026-11-27.md`, `release-1.51.22-2026-11-27.md`.

### b.3 Task file contents

A header, then dated checkpoint entries appended at the bottom. Earlier entries are not rewritten; the last entry is the current state. The header and template use no `#` or `##` line other than the title (`###` for entries), to match the existing style.

```
# N90 handoff directory

- Item: N90 (BACKLOG.md); plan: docs/superpowers/plans/2026-11-27-n90-handoff-directory-master-plan.md
- Branch and worktree: playtest, n-backlog-integration
- Earlier notes: none (or a link to the frozen copy's section, or an older task file)

### 2026-11-27 14:05 EST checkpoint (Sol, GPT Sol Low)

Stage: 3. Checkpoint commit: none (or the short SHA).
Changes: ...
Tests run: ... Skipped: ...
Open decisions: none (or [burnclouds] ...).
Next step: ...
Files to resume from: ...
Model change: none.
Codex usage, 2026-11-27 14:05 EST: five-hour 40% (resets 16:00) | not shown; weekly 62% (resets 2026-12-01 09:00) | unavailable | stale.
```

### b.4 Index file `docs/handoff.md`

Short and stable. It lists tasks; it does not hold task notes. Contents, in this order:

1. `# Handoff index` and three sentences: one file per task in `handoff/`; the naming rule; "Keep `## Detached builds` the last `##` section: the builder appends to it."
2. `## Open`: one line per open task, sorted by file name:
   `- [N90](handoff/N90-2026-11-27.md): playtest, n-backlog-integration; stage 3; waiting on owner review`
   The state phrase is one of `active`, `waiting on owner <what>`, `paused`. A session edits its own line only, and only when the state phrase changes, not at every checkpoint.
3. `## Closed`: one line per closed task: `- [N87](handoff/N87-2026-11-27.md): closed 2026-11-29, 1.51.22`. Release paperwork moves closed files to `docs/retired/handoff/` and drops their lines (D4).
4. `## Earlier notes`: one line linking `retired/handoff-full-2026-11-27.md`, the frozen single note (D2).
5. `## Detached builds`: last. Empty at cutover except for the heading. Only the builder writes here: one line per detached build, exactly as today.

The builder's check reads every line beginning `# ` or `## `; `### ` lines do not match, so task-style headings in the index would be harmless, but the index should not need them.

### b.5 Parallel work

Separate worktrees write different task files, so merges of task notes never conflict. Two branches adding index lines next to each other can produce a trivial merge conflict in `## Open`; resolve by keeping both lines in file-name order. Within one checkout, two sessions may run at once provided each writes only its own task file and its own index line.

### b.6 Release-plan wording

The finish plan's D4 row becomes: "N90 handoff directory: in scope for 1.51.22 (owner, 2026-11-27); index at `docs/handoff.md`, task files in `docs/handoff/`." Risk 10 becomes "Resolved by N90 once cut over; until then, one active writer per checkout." Line 128 becomes "records in the release prep note and the release task file (`docs/handoff/release-1.51.22-<date>.md`)". Line 34 becomes "`docs/handoff.md` N87 sections (now in the frozen copy; see N90)".

---

## (c) What a session writes at each checkpoint, and where

Following `AGENTS.md` lines 31–35 and 45 as amended in (f):

| Moment | Where | What |
|---|---|---|
| Session start | read `docs/handoff.md` (index), then the task's file and the files it names | nothing written; read `BACKLOG-add.md` |
| New task (backlog item, plan task or inbox entry) | create `docs/handoff/<ID>-<date>.md`; add one `## Open` line in the index | header and a first entry |
| Inbox entry | its own task file, as above | a short process description of the entry in invented or generic words; never inbox text copied in (it may name real people); the spec goes under `docs/superpowers/plans/` |
| Every checkpoint | the task's file only | one `###` entry: stage, branch and checkpoint commit, changes, tests run and skipped, open decisions, next concrete step, files to resume from, model change, Codex usage line |
| State phrase changes (waiting on owner, paused, resumed) | the task's line in `## Open` | the new state phrase |
| Codex usage | the checkpoint entry, as the fixed `Codex usage, <date> <time> <zone>:` line | five-hour window (only if the plan shows one), weekly used, reset times, or `unavailable` / `stale` (D3) |
| 90% weekly usage | the task's file, then the index line as `paused` | final entry; local checkpoint commit only if the owner asked for commits; stop |
| Model change | the checkpoint entry | from, to, reason |
| Names check (N75 record) | the release task file and the release prep note | the N75 record line: counts only, no names, no path |
| Deploy record (finish plan step 10) | the release task file and the release prep note | commit, version, build, N78 attempt, node-test result, names-check counts |
| Detached build | the index's `## Detached builds`, by the builder only | unchanged |
| Task closed | the task's file, then the index line moves to `## Closed` | final entry with the closing commit and version |

Content rules for every handoff file: process only. No real names, no club data, no path to real data or to the owner's home folders. Temp log paths (`/tmp/...`) are allowed, with the note that they do not survive a reboot. Each file passes `check-docs-for-names.js` before any commit that will be pushed.

---

## (d) Migration of the current note

Default (D2): **freeze, then seed.**

1. At cutover, every session stops writing `docs/handoff.md` (owner tells the open sessions; cutover takes minutes).
2. Copy the working-tree file, including its uncommitted sections, to a scratch file outside the repository, then to `docs/retired/handoff-full-2026-11-27.md`. The repository copy must be byte-identical to the scratch copy (`cmp`). No edits, so no history is lost and nothing is reworded.
3. Replace `docs/handoff.md` with the index (b.4). Do not `git mv`: the path must stay a file for the builder.
4. Seed a task file for each task the note shows as still open. Candidate list (the cutover session confirms each against BACKLOG and the owner before creating it; anything not confirmed stays only in the frozen copy):
   N3 (browser and live Drive checks), N74 (live-only deploy-contents rule), N79 (owner runs its test), N80 (browser check, then the AGENTS/README one-liners), N85, N86, N87 (browser verification, Stage 4), N89 (owner names check and backlog copy), T4 (review of the promotion), `release-1.51.22` (B3 source check, N86 publish note, live candidate and the `1.51.22` vs `1.51.22b` mismatch). The 2026-11-24/25 playtest channel, fixes, merge export and cancellation sections have no ID; they are covered by T4 and the N3 browser sitting, so no file unless the owner says otherwise.
5. Each seed file: the header with `Earlier notes: retired/handoff-full-2026-11-27.md, section "<exact heading>"` (a section name, not an anchor, because anchors are fragile), and one entry dated at cutover whose `Next step` sentence is copied verbatim from the last next step in that section. No other text is carried over.
6. Add a row to `docs/retired/README.md` and a row for `handoff.md` and `handoff/` to `docs/README.md`.

Alternatives for D2: (b) split every section into its own task file now (more history in place; about 20 files and a lot of mechanical rewriting with room for error); (c) start fresh and rely on git history (smallest change; the uncommitted 50 lines would be lost unless committed first, so not recommended).

Sequencing (D7): cut over after T1 (so the BACKLOG workflow section is present in `playtest`) and after the N80 AGENTS/README one-liners are either done or carried into the N80 task file; before Commit A, so 1.51.22 ships with the new layout and the release task file holds the deploy record.

---

## (e) Tests and build checks that read the handoff file

| Check | Reads | Under D1(a) | Under D1(b) |
|---|---|---|---|
| `make-deploy.sh` detached record, journal and rollback | `docs/handoff.md` | **unchanged**: same path, same `## Detached builds` section; the index keeps that section last so the builder appends a line and no second heading | path becomes `docs/handoff/detached-builds.md`; `docs_kind` must describe `docs/handoff`; `mkdir -p` and `rmdir` two levels; lines 249, 273–282, 387–389, 706, 758, 776 change; bump journal to `awana-swap-2` so an old journal is refused, not misread |
| `make-deploy-channel.test.js` | template `docs/handoff.md` | unchanged; plus one new case (below) | lines 37, 80, 274, 346 change; the F11 fault moves to the new path |
| `make-deploy.test.js` | template `docs/handoff.md` | unchanged | line 38 changes |
| `docs-in-step.test.js` | README test list | passes once README names the new test | same |
| `check-docs-for-names.js` and its test | tracked and untracked `.md` | covers `docs/handoff/` with no change | same |
| New `dev/app/test/handoff-dir.test.js` (D5) | index and task files | added | added, with paths adjusted |

**New case in `make-deploy-channel.test.js` (D1(a) only):** seed the copy's `docs/handoff.md` with an index-shaped invented text whose last section is `## Detached builds` (heading only, then one existing invented record line), run one detached playtest build, and assert that the file is the original plus exactly one new record line, with one `## Detached builds` heading in total. This proves the real index shape works; the existing case only covers a file without the section. It changes no builder code.

**New `handoff-dir.test.js` (Node, no browser, no data):**
1. `docs/handoff.md` exists and starts with `# Handoff index`.
2. Its `#`/`##` headings are, in order, `# Handoff index`, `## Open`, `## Closed`, `## Earlier notes`, `## Detached builds`, each once, and `## Detached builds` is last (the builder's rule).
3. Every line after `## Detached builds` matches `^\d{4}-\d{2}-\d{2} detached build: channel=(live|playtest) sha=[0-9a-f]{40}$`.
4. Every file in `docs/handoff/` matches the b.2 pattern.
5. Every `handoff/...` link in the index resolves, and every file in `docs/handoff/` is linked exactly once from `## Open` or `## Closed`.
6. Every task file starts with `# ` and has `- Item:`, `- Branch and worktree:` and `- Earlier notes:` lines.
7. `docs/retired/handoff-full-2026-11-27.md` exists (the frozen copy).

README gets one line in its test list, next to the make-deploy lines (about line 236): `node test/handoff-dir.test.js   # docs/handoff.md index and docs/handoff/ task files agree`.

---

## (f) `AGENTS.md` wording changes

**RULE CHANGE: the owner approves this text before it is applied.** Lines 31–34 and 45, current playtest text; line 19 is outside this change (it already differs between checkouts per N74).

Line 31, from "Resume from the handoff note and the files it names, not from prior chat." to:

> Resume from the task's handoff file (listed in `docs/handoff.md`) and the files it names, not from prior chat.

Line 32, from "...and record the entry in the handoff note." to:

> ...and create a handoff file for the entry (see below), describing it without copying inbox text.

Line 33, replace the whole bullet with:

> **One handoff file per task:** `docs/handoff/<ID>-<YYYY-MM-DD>.md`, where `<ID>` is the backlog ID, the plan's task ID, or a short lowercase slug, and the date is the day the file is created. `docs/handoff.md` is the index: add one line under `## Open` when you create a file, change it only when the task's state changes, and move it to `## Closed` when the task closes. Never write another task's file. Leave `## Detached builds` last; only the builder writes there. At every checkpoint, append a dated entry to your task's file with the backlog item or plan, branch and checkpoint commit, changes made, tests run and skipped, open decisions, and the next concrete step. Include the files and decisions a fresh session needs to resume. Keep durable rules here and task details in the backlog and plans.

Line 34, three phrase changes, the rest unchanged: "the handoff note records" becomes "the task's checkpoint entry records, on one line beginning `Codex usage, <date> <time> <zone>:`,"; "plan from the handoff note" becomes "plan from the newest such line across the open task files"; "update the handoff note" becomes "update the task's handoff file, mark its index line `paused`".

Line 45, "Record any model change in the handoff note." becomes:

> Record any model change in the task's handoff file.

Main-checkout `BACKLOG.md` (or the `playtest` copy after T1), line 14: "and in `docs/handoff.md`" becomes "and in the item's handoff file (`docs/handoff/`)". Line 18: "resume from the handoff note" becomes "resume from the item's handoff file". These are workflow text in the backlog, so the same approval covers them.

`README.md` line 394: "records the successful build in `docs/handoff.md`" becomes "records the successful build in the `Detached builds` section of `docs/handoff.md`, the handoff index".

---

## (g) Acceptance criteria

1. `docs/handoff.md` is the index described in b.4; it holds no task notes.
2. `docs/handoff/` exists, and every file in it matches `^[A-Za-z0-9][A-Za-z0-9.-]*-\d{4}-\d{2}-\d{2}\.md$`.
3. Every file in `docs/handoff/` is linked exactly once from `## Open` or `## Closed`, and every link resolves.
4. The index's last `#`/`##` heading is `## Detached builds`, and only record lines in the builder's format follow it.
5. `docs/retired/handoff-full-2026-11-27.md` is byte-identical to `docs/handoff.md` as it stood at cutover, including uncommitted sections (`cmp` against the scratch copy exits 0).
6. Each seeded task file names its section in the frozen copy, and its first `Next step` sentence equals that section's last next step.
7. `git diff -- make-deploy.sh` is empty, and the existing make-deploy test cases are unchanged (D1(a)).
8. A detached playtest build in a temp copy whose `docs/handoff.md` has the index shape appends exactly one record line and no second `## Detached builds` heading.
9. `AGENTS.md` lines 31–34 and 45, `BACKLOG.md` workflow lines 14 and 18, and `README.md` line 394 carry the approved wording, and no tracked file outside the historical plans listed in (a) still tells a session to write task notes to `docs/handoff.md`. Check: `git grep -n "handoff" -- AGENTS.md BACKLOG.md README.md docs/README.md` shows only new-rule text.
10. `docs/README.md` and `docs/retired/README.md` list the index, the folder and the frozen copy.
11. `node dev/tools/check-docs-for-names.js <real-data.json> --untracked` (owner-run, data outside every repository folder) reports no hit in `docs/handoff.md`, `docs/handoff/`, the frozen copy or this plan.
12. After `playtest` merges into `public`, `docs/handoff.md` on `public` is the index, not the 2434e30 template.
13. `git status --short -- deploy/` is the same before and after the N90 change; `deploy/` was not regenerated.
14. The finish plan's D4, risk 10 and lines 34 and 128 match b.6.

---

## (h) Test plan

Run from the repository root (`database/` in the main checkout, the worktree root here). Closest files only during work; the full suite only before a commit, and only after the owner confirms.

| Purpose | Command | Expect |
|---|---|---|
| Index and folder agree (AC 1–4, 10 partly) | `node dev/app/test/handoff-dir.test.js` | all pass |
| README names the new test | `node dev/app/test/docs-in-step.test.js` | all pass |
| Builder record with the index shape (AC 7, 8) | `node dev/app/test/make-deploy-channel.test.js` | all pass, including the new case; slow (minutes), all builds in temp copies |
| Builder unchanged (AC 7) | `git diff --quiet -- make-deploy.sh dev/app/test/make-deploy.test.js && echo unchanged` | `unchanged` |
| Frozen copy (AC 5) | `cmp <scratch copy taken at cutover> docs/retired/handoff-full-2026-11-27.md` | exit 0 |
| Names tool still works | `node dev/app/test/check-docs-for-names.test.js` | all pass |
| Names check (AC 11, owner) | `node dev/tools/check-docs-for-names.js <real-data.json> --untracked` | no hits |
| No deploy change (AC 13) | `git status --short -- deploy/` before and after | identical |
| Node regression, before commit | `sh dev/tools/run-tests.sh --node-only` | no new failures against the known baseline |

Never run `sh make-deploy.sh` in the worktree for N90. Negative checks at review: move `## Detached builds` above `## Closed` and confirm `handoff-dir.test.js` fails; add an unlinked file to `docs/handoff/` and confirm it fails; revert both.

---

## (i) Decisions for burnclouds

- **D1 [burnclouds]. Where the index lives.** (a) **Recommended:** `docs/handoff.md` becomes the index and keeps the builder's `## Detached builds` section last. No change to `make-deploy.sh`, its recovery journal or its tests in the release window; every existing reference to the path stays valid. (b) Index at `docs/handoff/README.md`, builder record moved to `docs/handoff/detached-builds.md`: tidier, but it changes the journalled swap and rollback code N80 just hardened, needs a journal format bump, and touches four test sites. If chosen, it needs its own Astra plan and Opus review, and probably belongs after 1.51.22.
- **D2 [burnclouds]. Migration.** **Recommended:** freeze the current note verbatim in `docs/retired/handoff-full-2026-11-27.md` and seed files only for confirmed open tasks, as in (d). Alternatives: split every section now, or start fresh on git history.
- **D3 [burnclouds]. Codex usage.** **Recommended:** in each checkpoint entry, on the fixed `Codex usage, ...` line, with the newest line across open files as the reading. Alternative: one shared "latest usage" line in the index (easier to find, but it is the one shared edit this item removes).
- **D4 [burnclouds]. Closed tasks.** **Recommended:** the index line moves to `## Closed`; release paperwork moves closed files to `docs/retired/handoff/` and drops their lines. Alternative: delete the line at close and leave the file (the completeness test then cannot catch a missing line).
- **D5 [burnclouds]. Consistency test.** **Recommended:** add `handoff-dir.test.js` and the one builder test case, so the layout cannot drift and the builder's "last section" rule is pinned. Alternative: no test; check by hand at release.
- **D6 [burnclouds]. Old plans.** **Recommended:** leave the N74, N75 and N80 plans and the names-check master plan as written (historical records); update only AGENTS.md, BACKLOG workflow, README and the live finish plan. The backlog entry's "update the N74 records" is satisfied because under D1(a) N74's record path is unchanged.
- **D7 [burnclouds]. When to cut over.** **Recommended:** after T1 and the N80 one-liners, before Commit A, with open sessions paused for the cutover. Implementation is documentation work for Haiku with Sonnet verifying; the test file is a small Sol task.
- **D8 [burnclouds]. AGENTS.md rule text in (f).** Approve, amend or reject. Nothing in (f) is applied before this answer.

# N90 implementation plan — one handoff file per task

Astra planning checkpoint for 1.51.22. Baseline is `playtest` at `889d31c`. Ranges refer to that commit unless marked as post-T1. [Master plan](../../superpowers/plans/2026-11-27-n90-handoff-directory-master-plan.md)

The owner approved D1, D2 and D8. Keep `docs/handoff.md` as the index and preserve the builder interface. Freeze the current note word for word under `docs/retired/`, and seed files only for confirmed open tasks. Apply the wording in master plan §(f) verbatim. The steps below use the master plan’s checkpoint, closing, test and sequencing defaults (D3–D7). They remain proposed defaults where they extend beyond the approved wording. Confirm the open-task list and cutover window with the owner before migration.

## 1. Prepare the cutover

- T1 is a dependency. On `889d31c`, `BACKLOG.md:5–11` has the old workflow and 24–61 lacks an N90 entry. After T1 brings in the canonical workflow and backlog, recheck the master plan's anchors at 14 (stage record), 18 (resume wording) and 92 (N90 entry). Use the text and item ID as anchors if T1 shifts the lines. Apply the §(f) wording to those first two lines and update N90's Stage. The N80 documentation additions are at `AGENTS.md:19` and `README.md:406` (deploy paragraph). Account for them before cutover or record them in an owner-confirmed N80 task file. Cut over before the finish plan's Commit A.
- Snapshot the existing `git diff -- deploy/` and `git status --short -- deploy/` outside the checkout for comparison. Pause writers of the legacy handoff during the capture and replacement.
- Use `docs/handoff.md:1–187` as the baseline locator. Copy the entire file as it exists at cutover, including working-tree updates, to a temporary snapshot and then to the new `docs/retired/handoff-full-2026-11-27.md`. Use `cmp "$n90_snapshot" docs/retired/handoff-full-2026-11-27.md` before replacing the original. If the owner’s names check finds material incompatible with verbatim publication, bring the conflict back to the owner before publishing.

## 2. Replace the shared note and seed confirmed tasks

| File and baseline lines | Edit |
| --- | --- |
| `docs/handoff.md:1–187` | Replace the contents in place. Use `# Handoff index`, a short task-file and naming guide, then `## Open`, `## Closed`, `## Earlier notes` and `## Detached builds` in that order. Put one file-name-sorted row per open task under Open, with a repo-relative task link, branch/worktree, stage and state. States are `active`, `waiting on owner <what>` and `paused`. Earlier notes links to `retired/handoff-full-2026-11-27.md`. End the initial file with the Detached builds heading and a newline. The builder appends its records there. |
| New `docs/handoff/<ID>-<YYYY-MM-DD>.md` | Use the creation date and backlog ID, plan task ID, or a short lowercase slug. Begin with a title, then `- Item:`, `- Branch and worktree:`, and `- Earlier notes:`. Use the exact source section heading from the frozen copy in the Earlier notes reference. Append one dated `###` checkpoint with stage, branch, checkpoint commit, changes, tests run and skipped, open decisions, next step, files to resume from, model change and the usage line. Copy only the last Next step sentence from the source section, after confirming it is safe to copy. If a confirmed task has no eligible source section or next step, record an agreed next step and the actual source status. |
| `docs/README.md:5–12` and `docs/retired/README.md:5–17` | Add a documentation-map row linking `handoff.md` and `handoff/`, and a retirement-table row for the frozen copy linking back to the index. |

Use the backlog and owner confirmation together. Source ranges in the current note are N3 at 1–48, N74 at 73–80, N79 at 81–84, N89 at 85–92, N80 at 93–102, N86 at 103–110, N85 at 111–116, N87 at 117–130, T4 at 131–166 and release follow-ups at 167–187. These identify candidates and do not determine their current states. For example, N86 is already ticked at `BACKLOG.md:58`, so seed it only if reconciliation confirms an open task. Resolve continuing work under the existing task IDs and release slug before creating any extra files.

Use append-only checkpoints. Include `Codex usage, <date> <time> <zone>:` with the five-hour reading when shown, weekly usage, reset times and any unavailable or stale status. Use the newest usage line across open files. At the 90% weekly stop, append the checkpoint and mark the task paused. On closure, move the index row to Closed and record closing commit and version. Under the proposed D4 archive convention, release paperwork moves closed files to `docs/retired/handoff/` and removes their index rows together. A reopened task gets a newly dated file and links to its prior file.

## 3. Update workflow and active release records

- `AGENTS.md:31–34, 45` takes the exact owner-approved edits in master plan §(f). Resume from the listed task file. Create a task file for inbox entries without copying inbox text. Replace the single-note bullet with the one-file-per-task bullet in full. Apply the three usage substitutions and the model-change substitution. Review these lines as a unit with the post-T1 `BACKLOG.md` wording from step 1.
- In `README.md:406`, update the detached-build sentence to identify the `Detached builds` section of `docs/handoff.md`, the handoff index. In the test list at `README.md:235–241`, add `node test/handoff-dir.test.js` next to the make-deploy tests with a short description of the index and task-file check.
- In `docs/superpowers/plans/2026-11-27-backlog-finish-plan.md:34, 71, 120, 128, 147, 167, 180, 193`, reference the frozen N87 sections, mark N90 in scope for 1.51.22, place the cutover before Commit A, update the deploy record to the release prep note and `docs/handoff/release-1.51.22-<date>.md`, and mark the parallel-write risk resolved once cut over. Remove the stale decision-pending references and preserve the single-writer rule until cutover. Carry the same deploy-record destination into the 1.51.22 release prep note when it exists. Record names-check counts only. Historical plans retain their recorded instructions.

## 4. Pin the index and builder contract

- Add `dev/app/test/handoff-dir.test.js`, a Node test reading only repository docs from the filesystem and the same assertion and exit pattern as `dev/app/test/docs-in-step.test.js:1–25`. Assert the exact title and ordered, unique level-1 and level-2 heading list. Under Detached builds accept only records of form `^\d{4}-\d{2}-\d{2} detached build: channel=(live|playtest) sha=[0-9a-f]{40}$`, allowing zero records and a terminal newline. Check that task files directly under `docs/handoff/` match `^[A-Za-z0-9][A-Za-z0-9.-]*-\d{4}-\d{2}-\d{2}\.md$`. Check that each task-file link resolves, that every task file is indexed exactly once across Open and Closed, and that each has the required title and metadata lines. Assert the frozen file exists and the Earlier notes link names it.
- In `dev/app/test/make-deploy-channel.test.js`, insert a case between the detached success case (234–256) and the refusal case (258–266). Use the existing `gitCopy`, `read`, `write`, `run` and `succeeded` helpers. In the detached temp copy seed an invented index with Detached builds last and one invented historical record. Run one detached playtest build. Assert the entire original text remains a byte-for-byte prefix, the suffix is exactly one UTC-dated playtest record for the temp copy's full HEAD SHA, and the heading occurs once. Preserve the existing coverage and fixtures.
- The builder interface is `make-deploy.sh:703–725, 756–780`. Keep the path and the last-heading rule. Verify its journal and rollback through the existing cases in `make-deploy-channel.test.js`. `make-deploy.sh` and `dev/app/test/make-deploy.test.js` should have empty diffs for N90.

## Acceptance and closest tests

Run from the repository root.

| Check | Command and expected result |
| --- | --- |
| Index headings, link coverage, task headers, frozen link and record format | `node dev/app/test/handoff-dir.test.js` passes. In a temp copy, put a heading after Detached builds and add an unlinked task file in separate runs. Each must fail its intended assertion. |
| README names the new test | `node dev/app/test/docs-in-step.test.js` passes. Current baseline is 7/0. |
| Builder appends to the final section and retains rollback behavior | `node dev/app/test/make-deploy-channel.test.js` passes its existing and new cases. Its builds run in temporary copies. |
| Builder and companion test unchanged | `git diff --quiet -- make-deploy.sh dev/app/test/make-deploy.test.js` exits 0. Compare the before and after deploy diff and status snapshots. |
| Verbatim freeze and seeded file provenance | `cmp "$n90_snapshot" docs/retired/handoff-full-2026-11-27.md` exits 0. Review all seeded files against the confirmed list and verify each source section and Next step against the snapshot. |
| Workflow and maps | `git diff --check` passes. Review `git grep -n -i handoff -- AGENTS.md BACKLOG.md README.md docs/README.md docs/retired/README.md` for current instructions and map links. Review both 1.51.22 release-record references. |
| Names tooling | `node dev/app/test/check-docs-for-names.test.js` passes using its invented fixtures. The owner runs the required names check with `--untracked` before publishing, including the archive, index, task files and implementation plan. |
| Release merge | Verify the merged `public` copy of `docs/handoff.md` passes the handoff directory test. |

Use `sh dev/tools/run-tests.sh --node-only` for broader regression checking if needed. The full suite runs only before an owner-confirmed commit. N90 verification uses the temp-copy builder tests and leaves the workspace deployment output alone. The planning run of the invented-fixture names-tool test was blocked at `spawnSync git` with `EPERM`. Run it in an environment that permits its temporary Git subprocess.

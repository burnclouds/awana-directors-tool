# Master plan: N80 (build and validate a complete candidate before replacing output)

Stage 1 (Opus), 2026-11-26. Input for the implementer (stage 2). Untracked; contains no real names, club details or real data paths. Run the names check on it before it is ever committed.

**Branch checked:** `playtest` at `2946cf0` (N73, N74 and N77 committed in `9f454b7`; N79 in `2946cf0`). Line numbers below are for `make-deploy.sh` at that commit (296 lines; the file has no uncommitted changes).

**Source of the item.** The worktree's `BACKLOG.md` has no N80 entry (its working copy carries uncommitted edits that are not ours). The N80 text used here comes from the brief and from the N74 master plan, line 6 ("N80 (build a complete candidate before replacing output) depends on N73 and N74"). **[burnclouds]** add the N80 line to `BACKLOG.md` when that file's pending edits are committed (Q1).

**Depends on:** N73 (the `DEPLOY_CONTENTS_ROOT` override in `deploy-contents.test.js`, committed) and N74 (channel argument, scratch, detached, live guard, committed). **Feeds:** N78 (CI record), which owns any `pages.yml` change.

---

## 1. Goal, non-goals, hard constraints

**Goal.** `make-deploy.sh` assembles the complete output for the channel it builds in a fresh candidate directory, runs every existing check there (the whole-site file scan, the N73 content validator on both channels, and the N74 live guard), and only then puts the candidate in place with renames. If any stage fails, including the swap itself, the previous approved output (`deploy/index.html` + `deploy/app/` for live, `deploy/playtest/index.html` + `deploy/playtest/app/` for playtest, or the earlier scratch build) is byte-identical to what it was before the run.

**Non-goals.**
- No new content rules. N80 calls the existing checks; it does not copy or change them.
- No change to `pages.yml` (N78), the test runner (N79), `.gitignore` (N89, uncommitted), `deploy-contents.test.js` (carries uncommitted N89 edits), or channel selection (N74, lines 1-107).
- No regeneration of `deploy/`. No run of `make-deploy.sh` in the worktree itself.

**Hard constraints for the implementer.**
1. **Output unchanged.** On the same source, the new script writes the same bytes and the same file list as the current script, for live and for playtest (AC 1-2). This matters because 1.51.21b is still being built, and its output must not change because of N80.
2. **Hands off what is not ours.** The worktree has uncommitted changes in `deploy/playtest/app/*` (including new untracked `icon-*.png`, `manifest.json` and `try/`), `.gitignore`, `BACKLOG.md`, `CHANGELOG.md`, `README.md`, `docs/handoff.md`, `docs/reference/playtest-checklist.md`, `dev/app/test/{check-docs-for-names,deploy-contents,gitignore}.test.js` and `dev/tools/check-docs-for-names.js`, plus several untracked plans. N80 edits only `make-deploy.sh`, `dev/app/test/make-deploy.test.js` and `dev/app/test/make-deploy-channel.test.js`, and one-line doc additions to `README.md` and `AGENTS.md` that go in after the code is green. For `README.md`, add lines only, and check afterwards that `git diff README.md` still shows the existing hunks. Before and after all work, record `git status --short` and a `deploy/` fingerprint (`find deploy -type f -print0 | sort -z | xargs -0 md5sum | md5sum`). Both must be identical.
3. **Invented data only.** Every build runs in a temporary copy (`mkdtemp`) using `dev/test-data/*TEST*` fixtures. No real data file is opened, listed or named.

---

## 2. (a) The current order of operations (`make-deploy.sh` at `2946cf0`)

| Lines | Step | Writes to the output? | Note for N80 |
|---|---|---|---|
| 5-7 | `set -e`, `cd` to script dir, unset `GIT_DIR`/`GIT_WORK_TREE` | no | keep |
| 9-29 | `refuse`/`usage`; channel argument (22); mode `normal`/`detached`/`scratch` (23-29) | no | keep |
| 30-31 | `target=deploy` or `deploy/playtest` | no | keep |
| 33-61 | plain copy vs branch vs detached guards (N74) | no | keep |
| 63-107 | scratch path checks, task marker, `new_scratch` decision | no | keep; the scratch target may be replaced in 84 |
| 108-113 | `ver`, `stamp`, terser present | no | keep |
| 114 | `build=$(mktemp -d)`; `trap 'rm -rf "$build"' EXIT` | no (`/tmp`, tmpfs here) | the trap is extended (4.5) |
| 115-123 | rsync `dev/app/` (non-JS files) into `$build/app` per channel | no | keep |
| 124-127 | scratch: no links or special files in `$build/app` | no | keep |
| 128-147 | per-channel source transform into `$build/source`; playtest suffix and hooks | no | keep |
| 148-149 | HTML and `version-history.html` into `$build/app` | no | keep |
| 150-153 | **N74 live guard**: `playtest.js`/`build-channel.js` in `$build` refused | no | keep; it is the live-guard reuse point |
| 154-155 | `backlog.html`, minify each script into `$build/app` | no | keep |
| 156-167 | changed vs **previous output** (`$target/app`), stale-version STOP (live) or NOTE (playtest) | no (reads `$target`) | keep; must compare with the previous output, not the candidate |
| 168-170 | candidate allowlist on `$build/app` | no | keep |
| 171-178 | `dev/test-data` TEST names and `fake: true` | no | keep |
| 179-188 | release id vs previous `sw.js` RELEASE | no (reads `$target`) | keep |
| **189-193** | **new scratch: `mkdir` target, write marker** | **yes** | moves into the candidate (4.2) |
| **194-195** | **`mkdir -p $target/app`; `rsync -a --delete $build/app/ $target/app/`** | **yes: deletes and replaces the previous app** | replaced by a copy into the candidate |
| 196 | stamped `index.html` written into `$target/app` | yes | candidate |
| 197-218 | `stamp-source.sh` on `$target/app/index.html` (can fail under `set -e`) | yes | candidate |
| 219-222 | `app-build-kind` / `app-detached` meta | yes | candidate |
| 224 | real `drive-config.js` copied | yes | candidate |
| 225 | redirect `$target/index.html` | yes | candidate |
| 227-237 | `try/` demo files and `try/manifest.json` (the `exit 1` at 231 aborts via the pipeline status) | yes | candidate |
| 240-248 | `sw.js` from the file list of `$target/app` | yes | candidate (same list, 4.2) |
| **250-258** | **final whole-target scan, after every write above** | reads | runs on the candidate (5.1) |
| 260-267 | `list_output` | no | runs after commit only |
| 268-289 | detached: list, then append the record to `docs/handoff.md`; failure exits 1 **after** the output was replaced | yes (handoff) | D2 |
| 290-296 | success messages | no | after commit only |

**The defect.** Lines 189-248 write into the live target in place, starting with an `rsync --delete` (195) that removes the previous app. Anything that fails after line 195 leaves a mixed or new, unvalidated tree in `deploy/`. That covers the `stamp-source.sh` failure under `set -e`, the `try/` STOP (231), the final scan (258), a disk-full error and an interrupt. Nothing restores the previous tree. The N73 content validator is not run by the builder at all. It runs only in tests and CI, on whatever was committed. A secret planted in `deploy-config/drive-config.js` therefore reaches `deploy/app/` silently and is only caught at CI time.

Current tests (`make-deploy.test.js:114-133`, `make-deploy-channel.test.js:134-142, 255-263, 320-331`) prove that failures **before** line 189 leave `deploy/` unchanged. None of them exercises a failure after line 195, so none goes red today for this defect.

---

## 3. Design overview

```
guards (1-107)  ->  lock + recover leftovers (new)  ->  build in $build (114-188, unchanged)
   ->  assemble candidate root (mirror of deploy/ minus this channel + new channel output; ex-189-248)
   ->  validate candidate: final scan (ex-250-258), N73 validator on both channels, N74 live guard
   ->  swap: rename old channel output aside, rename candidate in, (detached: record), commit
   ->  list + success messages (ex-260-296)  ->  cleanup
```

Two directories, two jobs:
- `$build` (existing, `mktemp -d` in `/tmp`): sources, minified files and scratch files. It is unchanged.
- `$cand` (new): the candidate root, laid out exactly like `deploy/`. It must be on the same filesystem as the target, so that the swap is a rename. Here `/tmp` is tmpfs and the checkout is ext4, so `$build` cannot be renamed into `deploy/`.

---

## 4. (b) The candidate directory

### 4.1 Where and how it is named

| Mode | Candidate parent (`$cand_parent`) | Candidate name |
|---|---|---|
| normal, detached | `$(git rev-parse --git-path awana-deploy)`: the per-worktree git dir (in this worktree, `<main repo>/.git/worktrees/<name>/awana-deploy`) | `$cand_parent/candidate.<channel>.XXXXXX` (`mktemp -d`) |
| plain copy (no git; tests, exports) | `$repo/.awana-deploy` | same |
| scratch | `$(dirname "$target")` (already outside `deploy/` and every checkout, checked at 84-94) | `.<basename of target>.awana-candidate.XXXXXX` |

The candidate parent is created with `mkdir -p`, and the lock lives there too (4.4). **[burnclouds] D1** chooses between the git-dir location (recommended) and a hidden folder at the repo root plus a `.gitignore` line.

Why the git dir is the default:
- It is never tracked, never staged by a broad `git add`, never uploaded, and needs no `.gitignore` edit. The `.gitignore` edit would land in a file that carries N89's uncommitted hunk.
- It is per worktree, so the main checkout and this worktree cannot collide.
- In this setup it shares a device with the worktree (`stat -c %d` gives the same value for both). The script still checks this before every swap (5.3, step S0), because a worktree's git dir can sit on another disk.
- Plain copies have no git dir. `GIT_CEILING_DIRECTORIES` at line 40 makes `rev-parse` fail there. They fall back to `$repo/.awana-deploy`, which is untracked by definition because a plain copy has no repository.

### 4.2 What goes in it

Here `$cand_target` is `$cand` for live and for scratch, and `$cand/playtest` for playtest.

1. **Mirror the rest of `deploy/`** (so both channels can be validated), except this channel's own output:
   - live: `rsync -a --exclude /app/ --exclude /index.html deploy/ "$cand/"` (anchored excludes, so `deploy/playtest/app` is copied)
   - playtest: `rsync -a --exclude /playtest/app/ --exclude /playtest/index.html deploy/ "$cand/"`
   - scratch: nothing (a scratch target holds one channel). For a reused scratch folder, copy only the marker. For a new one, write the marker in the candidate (ex-189-193).
   - `deploy/` absent (first deploy): nothing.

   The mirror is about 3.5 MB here. Copying it is cheap, and it means a stray file anywhere in `deploy/`, or a broken other channel, is seen before anything is replaced.
2. **This channel's new output**, by the current lines 194-248 retargeted from `$target` to `$cand_target`. The only other changes are `rsync -a --delete "$build/app/" "$target/app/"` becoming `mkdir -p "$cand_target/app"` plus `cp -a "$build/app/." "$cand_target/app/"` (the directory is fresh, so `--delete` has nothing to do), and the marker write. The checks at 156-188 keep reading `$target` (the previous output), unchanged.
   - Byte-identity: every write uses the same command on the same input, and `sw.js`'s `__SHELL__` list (240) is taken from `$cand_target/app`. That folder holds exactly the files `rsync --delete` left in `$target/app` plus the files written at 196-237, so the sorted list is the same. AC 1-2 prove it.

### 4.3 Cleanup on failure

- The EXIT trap becomes a `cleanup` function: `rm -rf "$build"`. If `swap_state` is `none` or `committed`, it also removes `$cand` and releases the lock. If the swap is in progress, it first rolls back (5.3), then removes. If rollback fails, it **keeps** `$cand` and the lock file contents and prints the restore command (5.3, F10b).
- Add `trap 'exit 129' HUP; trap 'exit 130' INT; trap 'exit 143' TERM`, so a signal runs the EXIT trap. dash runs the EXIT trap on `exit` from a signal handler, but not on an unhandled signal.
- `kill -9` and power loss leave `$cand` behind. The next run recovers it (4.4).

### 4.4 Lock and leftovers from an earlier run

These are new, after the guards (line 107) and before `$build` (line 114), so a refused invocation still never touches anything.

1. **Lock:** `mkdir "$cand_parent/lock"`, then write `$$` to `lock/pid`. If the lock exists and `kill -0 <pid>` succeeds, refuse with `STOP: another make-deploy run is using this checkout; deploy/ was not touched`. If the pid is dead, the lock is stale: take it over. There is one lock per checkout, covering both channels, because each channel's candidate mirrors the other.
2. **Leftovers** (`$cand_parent/candidate.*`, or the scratch-sibling pattern), each handled under the lock:
   - No `swap` journal: the run died before the swap. Remove it and print `NOTE: removed a candidate left by an earlier run; output was not changed by it`.
   - `swap` journal present: the run died inside the swap. Read the journal (channel and target, relative to the repo, no other data). If `old-app` is in the candidate, the previous output is restored: any new `app` at the target is moved into the leftover, then `old-app` is renamed back, and `old-index.html` is renamed back if present. Print `NOTE: restored the previous <channel> output after an interrupted run`. Then remove the leftover. The run never reached commit, so the previous output is the approved one.
   - If restoring fails, refuse with the manual `mv -T` commands and keep the leftover.
3. Then the build proceeds as normal.

### 4.5 Why the candidate must not sit inside `deploy/`

- **It would be published.** `pages.yml:57-59` uploads `path: deploy`, so a leftover candidate in a committed `deploy/` goes to Pages. It could hold, for example, a secret that failed the validator.
- **It would be committed and synced.** `deploy/` is tracked. A leftover shows in `git status`, a broad `git add` would stage it, and the names check would treat it as a document.
- **It breaks the checks it feeds.** The final scan (256) walks `$target`, and `deploy-contents` walks `deploy/app` and `deploy/playtest/app`. A candidate under `deploy/` gets scanned as output. Under `deploy/app` it gets flagged or deleted by `rsync --delete`. Under `deploy/playtest` the live scan's `-prune` of `./playtest` hides it.
- **It defeats N74's scratch guard.** Lines 85-89 refuse any scratch path that overlaps `deploy/`, `deploy/app`, `deploy/playtest` or `deploy/playtest/app`. A candidate inside those would contradict the reason that guard exists.
- **It sits in the tree being replaced.** For live, `deploy/` is the parent of what is swapped. A candidate inside a directory being renamed would move with it.

---

## 5. (c) Validating each channel in the candidate, and (d) the swap

### 5.1 Validation in the candidate, reusing the existing checks

These run in this order after 4.2. Each failure prints its existing message, with `deploy/ was not touched` (or `the scratch folder was not touched`) appended where the message did not already say it, and then exits 1.

1. **Final whole-site scan:** lines 250-258 verbatim, with `cd "$target"` replaced by `cd "$cand_target"` and `"$target/app/try"` by `"$cand_target/app/try"`. It keeps the `./playtest` prune for live and the marker exemption for scratch. The message stays `STOP: non-code files in deploy/:`, so existing matchers (`/STOP: non-code files/`) keep working, plus a second line saying deploy/ was not touched.
2. **N73 content validator on both channels:** `DEPLOY_CONTENTS_ROOT="$cand" node dev/app/test/deploy-contents.test.js`, output captured to `$build/validator.log`. If it exits non-zero, print the log and `STOP: the content check failed on the candidate; deploy/ was not touched`.
   - Reuse, not duplication. With the override set, the file runs only its two clean-tree tests (`deploy-contents.test.js` lines 37-38, 57-66 at HEAD), which are exactly "live clean" and "playtest clean or absent". Whatever version of the file is on disk is the version applied, including N89's `missing()` once N89 lands. No rule is copied into the shell script.
   - Fail closed: if `dev/app/test/deploy-contents.test.js` is missing, refuse with `STOP: the content validator is missing; deploy/ was not touched`.
   - For scratch, `$cand` holds one app at `app/`, so the validator checks it under the live name, and `playtest` is absent (a skip). Today both channels use the same `problems()` rules, so this is complete. If a live-only rule is added to the validator later (N74 D5b, not yet in the file), a scratch playtest build would need a channel hint. That is a follow-up, not N80 (H7).
3. **N74 live guard:** it stays where it is (150-153, on `$build`). This is the right place: it guards the live build's inputs, and the candidate's live app is a byte copy of `$build/app` plus files that cannot be named `playtest.js`/`build-channel.js` (`index.html`, `drive-config.js`, `try/*`, `sw.js`). If N74 D5b later adds the same rule to the validator, step 2 applies it to the candidate automatically, with no second copy in the script.
4. **Release checks:** the builder's own release checks (stale version 156-167, release id 179-188) stay before assembly, unchanged. They must compare the new build with the **previous** output, which the candidate replaces. `release-consistency.test.js` (CHANGELOG versus committed `deploy/app`) stays a CI and pre-push check. It has no root override, and in the builder it would fail every development build whose CHANGELOG top entry is not yet the page version. **[burnclouds] D3:** keep it out of the builder (recommended).

The other channel in the mirror is validated too. A pre-existing problem in `deploy/playtest` therefore stops a live build, and the reverse is also true, with the validator naming the channel. That is intended: `pages.yml` uploads both. **[burnclouds] D4** (default: yes, block).

### 5.2 CI ("upload")

`pages.yml` already validates before it uploads. The `test` job (21-32) runs `deploy-contents` (both channels, N73) and `release-consistency` under `AWANA_STRICT_DEPLOY=1`, and `deploy` has `needs: test` (34). The upload (57-59) is of the same commit. A failed or cancelled Pages deployment keeps the previous deployment serving, so GitHub's switch is atomic on its side. N80 makes **no** `pages.yml` change. Re-running the validator inside the `deploy` job, on the exact checkout it uploads, is a one-step hardening for N78 (D5).

### 5.3 The swap

State is held in `swap_state` (`none` → `prepared` → `moved-aside` → `moved-in` → `index-replaced` → [`recorded`] → `committed`). The journal `$cand/swap` holds the channel and the repo-relative target path.

- **S0, preflight** (nothing changed yet):
  - `mkdir -p "$target"` if it is absent. This is a first deploy or a new scratch build; an empty directory is not approved output.
  - Check `stat -c %d "$cand"` = `stat -c %d "$target"`. If they differ, refuse (`the candidate is on another filesystem; deploy/ was not touched`).
  - If `$target/index.html` exists, `cp -p` it to `$cand/old-index.html`.
  - Write the journal.
  - For new scratch, replace S1-S3 with one `mv -T "$cand" "$target"` after removing the empty `$target`. A rename onto a non-existent path is atomic. With `-T`, a target that appeared meanwhile and is non-empty makes `mv` fail instead of nesting inside it. After that, skip to S5.
- **S1:** if `$target/app` exists, `mv -T "$target/app" "$cand/old-app"`. If it fails, nothing has moved: STOP.
- **S2:** `mv -T "$cand_target/app" "$target/app"`. If it fails, `mv -T "$cand/old-app" "$target/app"` (rollback), then STOP.
- **S3:** `mv -f "$cand_target/index.html" "$target/index.html"`. A rename over a file is atomic. If it fails, reverse S2 and S1, restore `old-index.html`, then STOP.
- **S4 (detached only, under D2(a)):** append the record (lines 270-284 unchanged), after saving the handoff file's size. If it fails, truncate `docs/handoff.md` back to that size, reverse S3-S1, then STOP with the existing message `STOP: could not write the detached build record to docs/handoff.md`.
- **S5, commit:** set `swap_state=committed`, remove the journal, then `list_output` and the existing success messages (289-296), then cleanup removes `$cand` (and `old-app`).
  - If `rm -rf` of the leftover fails after commit, the output stays new and valid, a NOTE is printed, and the next run removes the leftover. It has no journal, so it counts as a pre-swap leftover.

**If the swap fails halfway.** Each step has an inverse that is a rename in the same directory pair, and the inverses run in reverse order. The script prints `STOP: the swap failed at <step>; the previous output was restored; deploy/ is as before`.

If an inverse itself fails, which needs a second I/O fault on the same filesystem, the script prints `STOP: the swap failed and could not be undone; the previous output is in <cand>/old-app; restore it with: mv -T <target>/app <cand>/new-app && mv -T <cand>/old-app <target>/app`. It keeps `$cand` and its journal, and exits 1. The next run then performs the same restore automatically (4.4).

There are two windows to be aware of. Between S1 and S2, `deploy/app` is briefly absent. That costs nothing, because `deploy/` is a local folder and Pages serves only what is committed. Between S2 and S3, the old redirect `index.html` sits with the new `app/`. The redirect is the same fixed text on every build (line 225), so this mixed state is byte-identical to the final state in practice.

**Why renames and not `mv --exchange`.** `mv --exchange` (`renameat2` with `RENAME_EXCHANGE`) makes S1+S2 one atomic step, and coreutils 9.12 here has it. CI's `ubuntu-latest` image ships an older coreutils, though, and `make-deploy.test.js` runs there, so a second code path would be needed. The two-rename form with a journal is portable and recoverable. Leave `--exchange` out.

---

## 6. (e) Failure matrix

"Before" means the snapshot of the previous output: `sum(tmp)` (content and file list of all of `deploy/`) or `snapshot()` of the scratch folder. "Intact" means the snapshot is equal after the run. Every row is a negative test in a temp copy.

| # | Stage fails | How the test causes it (temp copy, invented data) | Previous output afterwards | Test (file) |
|---|---|---|---|---|
| F0 | argument, branch, scratch-path guards (9-107) | existing cases | intact, nothing created | existing, `make-deploy-channel.test.js:144-229` |
| F1 | lock held by a live pid | create `lock/pid` holding the test process's own pid | intact; `STOP: another make-deploy run` | new, `make-deploy.test.js` |
| F2 | build or allowlist checks in `$build` (150-178) | existing stray, non-TEST, non-fake, banned-name cases | intact | existing, `make-deploy.test.js:115-133`, `make-deploy-channel.test.js:255-263, 320-331` |
| F3 | release checks (156-188) | existing style.css, script, manifest, removed-file cases | intact (existing check covers `style.css` only) | existing, plus add `sum()` equality to those four, `make-deploy.test.js:87-112` |
| F4 | **late**: `stamp-source.sh` fails during assembly | replace `dev/tools/stamp-source.sh` in the copy with `exit 3`; bump version | **intact**; no candidate left; exit non-zero | new, `make-deploy.test.js` (red today: rsync already replaced `deploy/app`) |
| F5 | **late**: final whole-site scan | plant `deploy/TEST-stray.txt` at the deploy root (pre-existing junk outside `app/`); bump version | **intact**, stray still there (it is part of the previous state); `STOP: non-code files` | new, `make-deploy.test.js` (red today) |
| F6 | **late**: N73 validator on the candidate, this channel | `deploy-config/drive-config.js` with a `client_secret` placeholder line; bump version | **intact**; `STOP: the content check failed`; log names `live:` | new, `make-deploy.test.js` (red today: the secret is written into `deploy/app`) |
| F7 | **late**: N73 validator, the *other* channel | live build with a non-fake `x-TEST.json` planted in `deploy/playtest/app/try/` | **intact** (both channels); log names `playtest:` | new, `make-deploy.test.js` (D4) |
| F8 | validator missing | delete `dev/app/test/deploy-contents.test.js` in the copy | intact; `STOP: the content validator is missing` | new, `make-deploy.test.js` |
| F9 | candidate on another filesystem | not reproducible without a second mount; test the check by a unit-sized shell call with two fake device ids, or skip with a `skip` line (never the runner's skip marker) | intact | new, optional (H5) |
| F10a | swap S1, S2 or S3 fails | `PATH` shim `mv` (a temp dir outside the copy) that fails on its Nth call and passes the rest to `/bin/mv`, run for N = 1, 2, 3 | **intact**; `STOP: the swap failed at …; … restored`; no leftover candidate | new, `make-deploy.test.js` |
| F10b | swap fails and rollback fails | shim fails call 2 and every later call | `deploy/app` absent, old app preserved in the leftover; STOP prints the restore command. The next normal run (no shim) restores it, and then `sum` equals before plus the new build | new, `make-deploy.test.js` |
| F11 | detached record fails (S4) | existing: `docs/handoff.md` replaced by a directory | under D2(a): **both channels intact**, handoff unchanged, no listing, no "refreshed". Under D2(b): as today | change `make-deploy-channel.test.js:265-276` (D2) |
| F12 | interrupt during assembly or validation | shim `node` that sends `kill -TERM $PPID` when called with `deploy-contents.test.js` | intact; candidate removed by the trap | new, `make-deploy.test.js` |
| F13 | interrupt inside the swap | shim `mv` that sends `kill -TERM $PPID` before its 2nd call | intact (the trap rolls back) | new |
| F14 | hard kill inside the swap | shim `mv` that sends `kill -KILL $PPID` on its 2nd call | after the kill, `deploy/app` is absent and the leftover has a journal. The next run prints `NOTE: restored …`, then builds; the previous output was restored before the build | new |
| F15 | leftover from an earlier failed run, no journal | create `<cand_parent>/candidate.live.TEST01/junk.txt` | the leftover is removed with a NOTE; the build proceeds normally | new |
| F16 | scratch, late failure | reused scratch folder with an F6 plant | the scratch folder is intact (`snapshot()`); the sibling candidate is removed | new, `make-deploy-channel.test.js` |

Shims go in a fresh `mkdtemp` directory, separate from the project copy, and are passed via `env.PATH` only to that one spawn. The shim `mv` resolves the real one with `command -v mv` computed before `PATH` is changed. The counter file sits in the shim directory.

---

## 7. (f) Acceptance criteria

1. **Same output, live.** In two plain copies of the same source with the same seeded `deploy/`, the current script (`git show 2946cf0:make-deploy.sh`) and the new script, each running `live`, produce `deploy/` trees with identical file lists and identical bytes (including `sw.js`'s SHELL list and RELEASE), and identical stdout.
2. **Same output, playtest.** The same holds for `playtest`, and `deploy/app` + `deploy/index.html` are byte-identical before and after the playtest build.
3. Every existing test in `make-deploy.test.js` and `make-deploy-channel.test.js` passes. The only edits are the fixture changes in 8.2 and the one D2 assertion change.
4. F4, F5 and F6 each exit non-zero, print their STOP line and `deploy/ was not touched`, and leave `sum(deploy)` equal to before. All three fail on the current script (shown red before the fix).
5. F7: a live build stops on a planted problem in the playtest channel. The output names `playtest:`, and both channels are unchanged.
6. F8: with the validator file missing, the build refuses and nothing changes.
7. F10a: for a failure at each of S1, S2 and S3, the previous output is byte-identical afterwards and no candidate remains in the candidate parent.
8. F10b: after a failed rollback, the STOP text contains the restore command. The next ordinary run restores the previous output first, and prints `NOTE: restored`.
9. F12-F14: a TERM during assembly, a TERM during the swap and a KILL during the swap each end with the previous output intact. For KILL, that holds after the next run's recovery and before that run builds.
10. F15: a leftover without a journal is removed with a NOTE, and the build's output equals a build without the leftover.
11. F1: a held lock refuses before any write. A stale lock (dead pid) is taken over.
12. No run creates anything under `deploy/` other than the channel's own `app/` and `index.html`. No candidate, lock or journal ever appears under `deploy/` or in `git status` of a git copy (normal mode, git-dir location).
13. Scratch: new and reused scratch builds give the same folder contents as before N80 (marker, `app-build-kind`, cache prefix). F16 leaves a reused scratch folder intact.
14. Detached: success records exactly as today (`make-deploy-channel.test.js:231-253` unchanged). F11 behaves as D2 decides.
15. No output contains `SKIP: needs real files`. No test or fixture uses anything but `dev/test-data/*TEST*` and invented strings.
16. In the real worktree, `git status --short` and the `deploy/` fingerprint are identical before and after all of stage 2's work.

---

## 8. (g) Test plan

### 8.1 Closest tests (run during work, from the worktree root)

- `node dev/app/test/make-deploy.test.js`
- `node dev/app/test/make-deploy-channel.test.js`
- `node dev/app/test/deploy-contents.test.js` (unchanged by N80; run it to confirm the override still behaves)
- `node dev/app/test/deploy-stamp.test.js` (stamp-source behavior unchanged)
- Equivalent: `sh dev/tools/run-tests.sh make-deploy` and `sh dev/tools/run-tests.sh deploy-`

`service-worker-browser.test.js` runs `make-deploy.sh live` on a copy that includes `dev/app/test`, so the validator is present. Run it once if Playwright is available. The full sweep runs only before a commit and only after burnclouds says so.

### 8.2 Fixture changes (both make-deploy test files share the same template code)

- Keep the validator in the copy. After `rm -rf dev/app/test`, add `mkdir dev/app/test && cp <root>/dev/app/test/deploy-contents.test.js dev/app/test/`. Do not edit the file itself.
- Seed a real playtest channel. Replace the `deploy/playtest/index.html` seed (`make-deploy.test.js:32-33`, `make-deploy-channel.test.js:31-32`) with a `run(template, 'playtest')` after the first live build. The plain copy permits it. The old seed (no `app/`) is a playtest channel without an app, which the N73 validator rightly fails, so every live build would stop under F7. Tests that relied on the old seed's single file compare snapshots, so they keep working. Check `named and nested plain playtest builds` (291-318) with the new seed.

### 8.3 The negative test for a late failure (write first, see it red on the current script)

```js
test('N80: a late failure (stray file at the deploy root) leaves both channels byte-identical', () => {
  const tmp = deployCopy(), before = sum(tmp);
  write(tmp, 'deploy/TEST-stray.txt', 'TEST\n'); const seeded = sum(tmp);
  bumpApp(tmp, '9.9.9');                                   // a build that would change deploy/app
  const r = run(tmp, 'live');
  assert.strictEqual(r.code, 1, r.out.slice(0, 300));
  assert.match(r.out, /STOP: non-code files/); assert.match(r.out, /deploy\/ was not touched/);
  assert.strictEqual(sum(tmp), seeded, 'deploy/ changed after a late failure');
  assert.notStrictEqual(seeded, before);                   // sanity: the plant is in the snapshot
});
```

Today this goes red at the `sum` assertion, because line 195 has already replaced `deploy/app` with 9.9.9 files. F4 and F6 follow the same shape. All three must be seen red before the fix is written (TDD) and green after.

### 8.4 Byte-identity proof (AC 1-2; run once, by hand, in the scratchpad)

1. Run `git archive 2946cf0 | tar -x -C <tmpA>`, then copy `deploy/` from the worktree with `cp -a`. That copy holds the uncommitted playtest files as a read-only source. It is a copy, so the worktree is unchanged. Link `node_modules` in.
2. Make `<tmpB>` the same way. Overwrite `make-deploy.sh` in `<tmpB>` with the new script.
3. In each copy, run `sh make-deploy.sh live` and then `sh make-deploy.sh playtest`. Plain copies are allowed to build both channels.
4. `diff -r <tmpA>/deploy <tmpB>/deploy` must print nothing. Compare the stdout of each step with `diff`.
5. `rm -rf` both copies. Take the worktree fingerprint and `git status --short` before step 1 and after step 5. They must be equal (AC 16).

### 8.5 Negative proof (stage 4)

Temporarily revert the candidate to writing `$target` directly, by pointing `cand_target` at `$target`, and confirm the F4, F5 and F6 tests go red. Remove the rollback in S2 and confirm F10a with N=2 goes red. Remove the recovery step and confirm F14 goes red. Revert each change.

### 8.6 Before a commit (only when burnclouds asks for one)

`AWANA_STRICT_DEPLOY=1 sh dev/tools/run-tests.sh --node-only` (the CI shape), then the full suite with the owner's go-ahead, then the names check per N75.

---

## 9. (h) Edge cases

- **H1, missing playtest channel.**
  - `deploy/playtest` absent: the mirror has none, the validator prints `skip` for playtest (N73), and the live build proceeds.
  - Building playtest with `deploy/playtest` absent: it is created by S0, the same as a first deploy.
  - `deploy/playtest` present without `app/`: the validator fails the candidate (D4), including for a live build. The message names the playtest channel.
  - The CI shape (no ignored files, so no `try/`, `manifest.json` or PNGs in committed playtest) is the validator's concern (N73/N89), not the builder's. The mirror copies what is on disk.
- **H2, scratch build.**
  - The candidate is a hidden sibling of the scratch target, so it inherits the 84-94 guarantees (outside `deploy/` and every checkout).
  - New scratch: one atomic rename of the whole candidate (marker included) into place. A target created concurrently makes `mv -T` fail, and nothing is overwritten.
  - Reused scratch: the marker and link checks (95-103) still run first, then the S1-S3 swap of `app/` and `index.html`. The marker is never replaced.
  - The scratch NOTE (294-296) prints only after commit.
- **H3, detached build.** Same flow as normal. `app-detached` is stamped in the candidate. The record is written per D2. Refusals at 55-61 happen before the lock, so they still say `deploy/ was not touched` truthfully.
- **H4, interrupted run.** TERM, INT or HUP before S1 gives a clean exit with the candidate removed. During S1-S4 the trap rolls back. KILL or power loss leaves a journal, and the next run recovers it (F12-F14). Ctrl-C during the validator subprocess: dash delivers SIGINT to the foreground process group, so `node` exits and then the shell's INT trap runs.
- **H5, candidate parent on another filesystem.** The device check at S0 refuses. Possible only if a worktree's git dir is on another disk, or a scratch target is a mount point. The workaround is a plain copy, or D1(b).
- **H6, leftover candidate from an earlier failed run.** Handled under the lock (4.4). A leftover from a run that is still alive is protected by the lock's pid check, never deleted. A leftover whose journal names a target that no longer exists (deploy removed by hand) is removed with a NOTE, without restoring.
- **H7, a future live-only validator rule.** If N74 D5b adds "no `playtest.js` in live" to the validator, scratch playtest builds validated under the live name would trip it. Add a channel hint then, which needs a change to `deploy-contents.test.js` after N89 lands. Not in N80.
- **H8, the uncommitted playtest files in this worktree.** A live build's mirror copies them read-only into the candidate and validates them. Only a playtest build would replace `deploy/playtest/app`, and stage 2 never runs one in the worktree (constraint 2).
- **H9, git and sync clients.** Replacing `deploy/app` by rename changes inodes, not content, so `git status` shows only content changes. Sync clients may see a directory move followed by a new directory, which is harmless but churns. `--git-path` keeps the candidate inside the git dir, which sync tools that skip `.git` will ignore.
- **H10, two worktrees building at once.** Each has its own git dir, so they get separate candidate parents and locks. Their `deploy/` trees are separate folders.
- **H11, `set -e` inside functions.** The rollback and recovery helpers run in `if !` and `||` contexts, where `set -e` is off. Every step in them checks its own status and returns non-zero explicitly, as `record_detached` does today (271-284).

---

## 10. (i) Decisions for burnclouds

- **D1 [burnclouds]: where the candidate lives.**
  - (a) Recommended: the per-worktree git dir (`git rev-parse --git-path awana-deploy`), falling back to `$repo/.awana-deploy` in plain copies. It is never tracked or uploaded, needs no `.gitignore` edit, and sits on the same disk here.
  - (b) A hidden folder at the repo root, plus a `.gitignore` line added after N89's `.gitignore` hunk is committed. It is easier to find by hand, but it is a new tracked-file edit and leaves untracked noise until then.
- **D2 [burnclouds]: the detached record inside the transaction.**
  - (a) Recommended: the `docs/handoff.md` append happens before commit. If it fails, the swap rolls back and the handoff is truncated back, so a failed record leaves both channels unchanged. This changes one N74 test (`make-deploy-channel.test.js:265-276`): the output listing is no longer printed before the record, and playtest must also be unchanged.
  - (b) Keep N74's behavior (output replaced, then STOP), as a documented exception to N80.
- **D3 [burnclouds]: `release-consistency.test.js` in the builder.** Default no. It stays a CI and pre-push check (5.1.4).
- **D4 [burnclouds]: a problem in the other channel blocks this channel's build.** Default yes, because Pages uploads both (5.1, F7).
- **D5 [burnclouds]: re-validation inside the CI `deploy` job before upload.** Default: defer to N78. No `pages.yml` change in N80.
- **Q1 [burnclouds]:** add the N80 entry to `BACKLOG.md` (currently absent), with a `<!-- publish: private -->` note like N74's, when that file's pending edits are committed.

---

## 11. Handoff to the implementer

**Touch:**
- `make-deploy.sh`: lock and recovery after line 107, the trap at 114, candidate assembly replacing 189-248, validation replacing 250-258, swap, and the detached/success tail 260-296.
- `dev/app/test/make-deploy.test.js`: the fixture (8.2) and F1, F3-F10, F12-F15.
- `dev/app/test/make-deploy-channel.test.js`: the fixture (8.2), F11 per D2, and F16.
- Docs, after green: one line each in `AGENTS.md` and `README.md` (the deploy step) saying that the build validates a candidate and swaps, and naming the candidate location. Additions only in `README.md`.

**Leave alone:**
- `deploy/` (no regeneration)
- `deploy-contents.test.js`, `release-consistency.test.js` and `gitignore.test.js`
- `.gitignore`, `pages.yml`, the runner and `stamp-source.sh`
- `BACKLOG.md`, `CHANGELOG.md`, `docs/handoff.md` (except as written by tests in temp copies)
- every uncommitted file listed in section 1

**Bring back to Opus, do not decide:**
- any change to output bytes or stdout on success
- any rule copied from the validator into the script
- `mv --exchange`
- a candidate location other than D1's
- touching `deploy-contents.test.js`
- any test hook in `make-deploy.sh` (failures are injected with `PATH` shims only)

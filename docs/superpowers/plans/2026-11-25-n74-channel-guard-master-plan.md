# N74 master plan: the builder needs an explicit channel and refuses an unknown or detached branch

**Stage:** 1 master plan (Opus, data safety). Next: stage 2, implementation plan (Astra, Medium), then Sol (Low), then Sonnet verify.
**Branch / worktree:** `playtest`, in the `n-backlog-integration` worktree (HEAD `9a46d8f` when this was written).
**Priority:** P1 (a live site overwritten).
**Depends on:** nothing. **Feeds:** N80 (build a complete candidate before replacing output) depends on N73 and N74.
**This file is an untracked plan.** Run the names check (N75, `--untracked`) before it is ever staged.
**Revised 2026-11-25 with the owner's decisions:** feature branches (old D-C) build only to a marked scratch folder outside `deploy/`; a detached HEAD (old D-D) builds only with an explicit override flag, which stamps the SHA and records it in the release note. D-A, D-B and D5 are still open.

---

## 1. Goal and non-goals

**Goal.** `make-deploy.sh` builds a channel only when it is told which one, and only from a checkout where that channel makes sense.
- With no channel, an unknown channel, a detached HEAD without the override flag, or a branch that does not match the channel, it stops before it writes anything, and `deploy/` (both `deploy/app` and `deploy/playtest`) stays byte-identical.
- A feature branch never writes to `deploy/`. It can build only into a scratch folder outside `deploy/`, and that output is marked as a feature-branch build. Nothing on a feature branch can change the live or playtest site.
- A detached HEAD builds only with an explicit override flag plus the channel argument. That build is stamped with the full commit SHA, and a line naming the SHA and channel goes into the release note.

**Non-goals.**
- Building a complete candidate before replacing output (N80). N74 only moves the decision to the top of the script; the order of the later checks and the `rsync --delete` stays as it is.
- Pages workflow permissions, deploy record and URL (N78). `.github/workflows/pages.yml` is not changed.
- The content and privacy validator rules (N73), except the one optional live-only guard in 5.8 (D5).
- The `public` branch's own `make-deploy.sh`. It has no channel logic and always builds live (verified: `git show public:make-deploy.sh` lines 1-12). N74 lands there only when `playtest` is merged into `public`.
- Any change to the live build output. A live build with `live` from an allowed branch must produce the same bytes as today.

---

## 2. Current behavior (verified 2026-11-25 against the worktree)

`make-deploy.sh` (127 lines):

| Line(s) | What it does today | Why it is a problem |
|---|---|---|
| 4 | `cd "$(dirname "$0")"` | Fine; the script judges its own folder. |
| 5 | `branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null \|\| echo unknown)` | A detached HEAD prints `HEAD`; no git prints `unknown`. Neither is refused. |
| 6-11 | `channel=live; target=deploy`, switched to `playtest` / `deploy/playtest` only when `branch = playtest` | **The fallback.** Any branch other than `playtest` (detached, a feature branch, no git) builds the live channel into `deploy/app`. A detached checkout of a playtest commit (rebase, bisect, `git checkout <sha>`) builds live from playtest sources and overwrites `deploy/app`. |
| 17 | terser check | First possible exit. Writes nothing. |
| 18-19 | `mktemp -d` build folder | Temporary only, removed by the trap. Not output. |
| 25-42 | channel-specific source rewrite (`live_source` strip vs `PLAYTEST:` unwrap, `build-channel.js`, `playtest.js`, version suffix) | Depends on `channel`. |
| 58 | stale-version STOP for live, NOTE for playtest | Depends on `playtest_suffix`. |
| 59-78 | every pre-write check (non-code files, TEST names, `fake: true`, release id), comparing against `$target/app` | Comment at line 59 already promises "BEFORE anything in deploy/ is written". |
| 79-81 | **first write**: `mkdir -p "$target/app"`, `rsync -a --delete "$build/app/" "$target/app/"`, stamped `index.html` | From here on a wrong `target` destroys the other channel's committed output. |
| 82-101 | live: source-change stamp from `git diff HEAD`; playtest: `stamp-source.sh` auto | Tolerates no git (line 83). |
| 103-104 | `drive-config.js` copy; `"$target/index.html"` redirect page | Writes. |
| 106-123 | `try/` demo files, manifest, service worker (`awana-playtest-shell-` prefix for playtest, lines 121-123) | Writes. |
| 124-126 | final whole-target scan (prunes `$target/playtest`) | Runs after the writes (N80's problem, not N74's). |

`.github/workflows/pages.yml` (60 lines): builds nothing. The `test` job (lines 21-32) runs `sh dev/tools/run-tests.sh --node-only` with `AWANA_STRICT_DEPLOY=1`; the `deploy` job uploads the committed `deploy/` folder as is (lines 56-58), which includes `deploy/playtest` (verified present on `public` and `origin/main`). Whatever the builder wrote into `deploy/` on a branch that later reaches `main` is published. The guard has to be in the builder; CI can only catch a signature (5.8).

Callers of `make-deploy.sh` that rely on the fallback today:
- `dev/app/test/make-deploy.test.js:33-36` `run(tmp)` spawns `sh make-deploy.sh` with no argument in a temp copy that has no `.git`, so it builds live through the fallback. Used by the template build (line 27) and every test.
- `dev/app/test/service-worker-browser.test.js:10` `cp.execSync('sh make-deploy.sh', { cwd: tmp })`, same pattern (browser test; skipped under `--node-only`).
- Docs: `README.md` lines 22, 235, 391 (`./make-deploy.sh`), `AGENTS.md` line 19.

`dev/tools/stamp-source.sh` writes `<meta name="app-source">` with the **short** SHA (`git rev-parse --short HEAD`), plus `+changes` when `dev/app` differs from HEAD.

Test style to follow:
- `make-deploy.test.js`: synchronous `test(name, fn)`, `deployCopy()` clones a once-built template, `run(tmp)`, `sum(tmp)` hashes every file and the file list under `deploy/` (line 40), and the "Task 4" negative tests (lines 81-100) assert `code === 1`, a `STOP:` message, and `sum(tmp) === before`.
- `deploy-contents.test.js` (N73, uncommitted in the worktree): planted problems only in temp copies (`withTempDeploy`, lines 70-81), per-channel assertions that name the channel and assert the other channel is clean (`planted`, lines 89-101), and a subprocess check (`validate`, lines 103-120). Invented data only.

---

## 3. Design

### 3.1 How the channel is passed

**One required positional channel argument**, optionally followed by exactly one flag:

| Form | Allowed where | Writes to |
|---|---|---|
| `sh make-deploy.sh <channel>` | an allowed branch for that channel (3.2), or a no-git copy (D-B) | `deploy/` (live) or `deploy/playtest/` (playtest) |
| `sh make-deploy.sh <channel> --scratch <dir>` | a feature branch only (3.4) | `<dir>`, which must be outside `deploy/` |
| `sh make-deploy.sh <channel> --allow-detached` | a detached HEAD only (3.5) | the channel's normal target |

- The channel is the first argument, case-sensitive, exactly `live` or `playtest`. These all stop: no argument, an empty string, `LIVE`, `--channel=live`, a flag with no channel (`sh make-deploy.sh --allow-detached`), an unknown flag, a flag in the wrong state (`--allow-detached` on a branch, `--scratch` on `public`, `main` or `playtest`, either flag in a no-git copy), both flags together, `--scratch` without a folder, or any extra argument.
- Flag names are Astra's to finalise; the behaviour is fixed.
- No environment-variable form in the default design (D-A, open).
- The argument is the authority for **what** to build. The git state (3.2) decides whether, and where, this checkout may build it. The branch never picks the channel any more.
- The decision runs immediately after `cd` (line 4), before the terser check, so a refusal happens even on a machine without `node_modules`, and long before line 79.
- `target` is `deploy` for `live` and `deploy/playtest` for `playtest`, except in a scratch build, where it is the scratch folder (3.4). Lines 6-11 are replaced; everything after line 11 keeps reading `channel` and `target` as today.

### 3.2 The git state

The script first ignores any inherited `GIT_DIR` / `GIT_WORK_TREE` (unset them), so it judges the folder it `cd`'d into, not a caller's repository (a git hook, for example, runs with `GIT_DIR` set).

| State | How it is detected | Result |
|---|---|---|
| **A git checkout of this folder, on a branch** | `git rev-parse --show-toplevel` succeeds and equals `pwd -P`; `git symbolic-ref -q --short HEAD` prints a name | The channel map below decides. |
| **Detached HEAD** | toplevel matches, `symbolic-ref` fails | Without `--allow-detached`: stops, for **both** channels. With it: builds as in 3.5. |
| **Not a git checkout** (no `git`, no `.git`, or the folder sits inside some other repository, so the toplevel is not this folder) | `command -v git` fails, or `rev-parse` fails, or the toplevel differs | Default: builds with the explicit argument and prints a `NOTE:` line saying the channel came from the argument only. This is the test-copy case. **Open: D-B.** Neither flag is accepted here. |

**Channel map** (feature-branch row decided 2026-11-25; the other rows are the plan's design):

| Branch | `live` | `playtest` |
|---|---|---|
| `public` | allowed, to `deploy/` | **stops** |
| `main` | allowed, to `deploy/` | **stops** |
| `playtest` | **stops** | allowed, to `deploy/playtest/` |
| any other name (a feature branch) | **stops** without `--scratch`; with it, a scratch build only | **stops** without `--scratch`; with it, a scratch build only |

Why `live` stops on `playtest`: the live tree on the `playtest` branch arrives by merging `public` (merge `9a46d8f` updated `deploy/app/*` that way). It is never built there. A live build on `playtest` strips the playtest hooks from playtest-only sources and writes a live tree that `public` never had.

Why `playtest` stops on `public`/`main`: `dev/app/playtest/` does not exist on `public` (verified: `git ls-tree public dev/app/playtest` is empty), so a playtest build there would fail late or produce a broken playtest tree that Pages then publishes from `main`.

An unborn branch (a fresh `git init` with no commit) has a name from `symbolic-ref`, so it falls under the map like any other name. Note the scratch marker needs a SHA (3.4); an unborn feature branch has none, so its scratch build stops.

### 3.3 Messages

Every refusal starts with `STOP:`, exits with status **1** (the existing tests assert `code === 1`), and names what was seen. A refusal for `deploy/` ends with `deploy/ was not touched`. Wording is Astra's to finalise; the tests match on stable fragments:

| Case | Fragment the test matches |
|---|---|
| missing, empty, unknown or extra argument; unknown flag; flag with no channel; both flags; flag in the wrong state | `STOP: say which channel to build` and the usage lines |
| detached HEAD without the flag | `STOP: HEAD is detached` |
| `public`/`main`/`playtest` with the wrong channel | `STOP: the <channel> channel is not built on branch <name>` |
| feature branch without `--scratch` | `STOP: a feature branch builds only to a scratch folder` |
| scratch folder at, inside, or above `deploy/` (or inside the repository, if D-E keeps that default) | `STOP: the scratch folder must be outside deploy/` |

### 3.4 Feature branches: scratch builds only (decided 2026-11-25)

A feature branch is any branch not in the map (`public`, `main`, `playtest`).

- **Without `--scratch`** it stops before line 17 and writes nothing anywhere.
- **With `--scratch <dir>`**, `target` is `<dir>`. Everything the build writes (the app, the redirect page, `try/`, the service worker) goes under `<dir>`; nothing is written under `deploy/`.
- **Folder check, before any write.** `<dir>` is resolved to a real path, following symlinks (if it does not exist yet, resolve its nearest existing parent and append the rest). The build stops if that path is the repository's `deploy/`, anything inside it, or any parent of it (so `--scratch .` stops too). Any symlink inside an existing `<dir>` that leads into `deploy/` also stops it; Astra confirms how `rsync -a --delete` treats symlinks in the target and brings back any doubt.
- **Inside the working tree but outside `deploy/`?** Open. Default: **the scratch folder must be outside the repository**, so a broad `git add` can never pick the output up. **[burnclouds]** (D-E).
- **Marking.** The scratch output is marked as a feature-branch build in three ways, and nothing else in the app changes:
  - `index.html` carries `<meta name="app-build-kind" content="feature:<branch>@<short SHA>">`, next to the `app-source` line.
  - The service-worker cache prefix gains a feature part (for example `awana-feature-shell-` for live, `awana-playtest-feature-shell-` for playtest), so a scratch build opened in a browser never shares a cache with the live or playtest site.
  - The build ends with `NOTE: feature-branch build of <channel> in <dir>; not for deploy/`.
  - The branch name is written only after it passes a `[A-Za-z0-9._/-]+` check (otherwise the build stops), so a branch name cannot inject markup.
- **Comparisons.** The version-bump and release-id checks (lines 47-78) compare against `<dir>/app` (usually empty, so a first build), never against `deploy/`.
- The `deploy-contents` CI check never sees scratch output, because it is outside `deploy/`.

### 3.5 Detached HEAD: refused unless the override flag is given (decided 2026-11-25)

- **Without `--allow-detached`**, a detached HEAD stops before line 17, for both channels. The message says to check out the branch, or to use the flag on purpose. A rebase, bisect or `git checkout <sha>` therefore cannot rewrite `deploy/` by accident.
- **With `--allow-detached`**, the channel argument is still required. The target is the channel's normal one (`deploy/` or `deploy/playtest/`).
- **SHA stamp.** The output `index.html` carries `<meta name="app-detached" content="<full 40-character SHA>">` next to the `app-source` line (which keeps its short form). The builder writes it, not `stamp-source.sh`, so that script and its test stay unchanged.
- **Release-note line.** Only after the build has passed its final scan (lines 124-126), the builder appends one line to the release note: `<UTC date> detached build: channel=<channel> sha=<full SHA>`. A refused or failed build writes no line. The line holds no names and no paths.
- **Which file is the release note.** The repo has no fixed release-note file yet (the N73/N75 master plan's D4 calls the deploy record "`docs/handoff.md` plus the release prep note"). Default: append to `docs/handoff.md` under a heading `Detached builds`, created if missing. **[burnclouds]** confirm, or name the release prep note's path (D-F).
- **Ancestry check?** Should the flag also require the detached commit to be reachable from the channel's branch (`playtest` for playtest, `public` or `main` for live)? Default: **no**; the stamp and the note are the safeguard burnclouds chose. **[burnclouds]** (D-G).
- The flag does not combine with `--scratch`. A detached commit on a feature line has no branch, so it can build only with `--allow-detached` to a channel's normal target; if burnclouds wants a detached scratch build instead, that is a change to bring back.

### 3.6 What does not change

- Everything from line 12 on, apart from `target`, the two markers above and the release-note line. The old `branch` variable is gone. The live source-change stamp at lines 82-101 and `stamp-source.sh` still tolerate no git.
- Live output bytes for `sh make-deploy.sh live` on `public`/`main`, or in a no-git copy, are identical to today's no-argument build. A test asserts it (AC 9).

---

## 4. Acceptance criteria

Each one is a test, or a step in section 6, that turns red if it fails. "Unchanged" means `sum(tmp)` (make-deploy.test.js line 40, covering all of `deploy/` including `deploy/playtest`) is the same before and after.

1. `sh make-deploy.sh` with **no argument** exits 1, prints `STOP: say which channel to build`, and `deploy/` is unchanged.
2. With an **empty argument**, an **unknown value** (`staging`), a **wrong case** (`LIVE`), **two channels** (`live playtest`), an **unknown flag**, a **flag with no channel**, and **both flags together**: each exits 1 with the same message, and `deploy/` is unchanged.
3. With **no argument and no `deploy/` folder**, the script exits 1 and `deploy/` still does not exist (it fails before line 79's `mkdir`).
4. On a **feature branch** (invented name, for example `n74-test-branch`), `live` and `playtest` without `--scratch` each exit 1 with `STOP: a feature branch builds only to a scratch folder`, and `deploy/` is unchanged.
5. On a feature branch with `--scratch <temp dir outside the copy>`, `live` and `playtest` each exit 0; `deploy/` is unchanged; the scratch `index.html` has `app-build-kind` `feature:n74-test-branch@<short SHA>`; the scratch `sw.js` uses the feature cache prefix; the output ends with the feature `NOTE:`.
6. On a feature branch, `--scratch` pointing at `deploy/`, at `deploy/app`, at `deploy/playtest/app`, at `.` (a parent of `deploy/`), at a new subfolder of `deploy/`, and at a symlink that resolves into `deploy/`: each exits 1 with `STOP: the scratch folder must be outside deploy/`, and `deploy/` is unchanged. If D-E keeps its default, a scratch folder inside the copy but outside `deploy/` is refused the same way.
7. With a **detached HEAD** and no flag, `live` and `playtest` each exit 1 with `STOP: HEAD is detached`, and `deploy/` is unchanged.
8. With a detached HEAD and `--allow-detached` but no channel, the script exits 1 (AC 2's message), `deploy/` is unchanged, and no release-note line is written.
9. With a detached HEAD, `live --allow-detached` and `playtest --allow-detached` each exit 0, write only their own target (the other channel's tree is byte-identical), stamp `app-detached` with the full 40-character SHA of HEAD, and append exactly one line `... detached build: channel=<channel> sha=<full SHA>` to the release note. A detached build that is refused later (for example a planted non-code file) writes no line.
10. On branch **`playtest`** with `live`, and on branch **`public`** with `playtest`: each exits 1 (branch mismatch), and `deploy/` is unchanged.
11. On branch `playtest` with `playtest`, the script exits 0, writes `deploy/playtest/app/build-channel.js`, and `deploy/app` is byte-identical to before.
12. On branch `public` with `live`, and in a **no-git copy** with `live`, the script exits 0 and the live output equals the output of today's script (no argument, no git) on the same sources, file for file, except the commit-dependent `app-source` line. No `app-build-kind` or `app-detached` line appears.
13. `--allow-detached` on a branch, `--scratch` on `public`/`main`/`playtest`, and either flag in a no-git copy each exit 1 with AC 2's message, and `deploy/` is unchanged.
14. In a no-git copy, `live` prints the `NOTE:` line and builds; `playtest` builds `deploy/playtest` only (subject to D-B).
15. A copy placed inside another git repository (the toplevel is not the copy's folder) is treated as no git and does not take the outer repository's branch. An inherited `GIT_DIR` pointing at another repository on branch `playtest` changes no result above.
16. Every existing test in `make-deploy.test.js` still passes, with `run()` passing `live`.
17. **If D5 is accepted:** (a) a live build whose candidate contains `playtest.js` or `build-channel.js` stops before writing, `deploy/` unchanged; (b) `deploy-contents.test.js` fails the live check when either file is planted in a temp copy of the live tree, passes when they are in the playtest tree, and passes on the committed tree.

---

## 5. Edge cases

1. **Missing argument.** AC 1 and 3. Every documented `sh make-deploy.sh` becomes `sh make-deploy.sh live` or `... playtest`. **[burnclouds]** should know before this lands.
2. **Feature branch (decided).** AC 4-6. No feature branch can write to `deploy/`. Today such a branch silently builds live into its own `deploy/app`, which can then ride a merge into `playtest` or `public`; after N74 that is impossible.
3. **Scratch folder escapes.** AC 6. Relative paths, `..`, trailing slashes, symlinks and not-yet-existing folders must all be resolved before the check. The test copy's own `deploy/` is the target to protect in the tests; the real repo's `deploy/` is never used.
4. **Detached HEAD (decided).** AC 7-9. Covers rebase, bisect, `git checkout <sha>`, and the N75 pre-push detached worktree if anyone ever runs the builder there (without the flag it stops).
5. **The release-note write.** It is the only write outside the target. It happens last, after the final scan, so it never records a build that did not finish. It must append, never rewrite, the file; and in the tests it writes only into the temp copy. If D-F names a file that does not exist in a copy, it is created.
6. **A worktree with no git.** Three shapes: `git` not installed, no `.git` (the temp copies the tests and the service-worker test use), and a copy nested inside another repository. All three build with an explicit argument and print `NOTE:` by default (AC 14, 15). A no-git copy cannot be pushed, so it cannot overwrite the live site. **Open: D-B.** A real `git worktree` has a `.git` file, so it is a checkout, not this case.
7. **A live build that accidentally gets playtest input.** Two readings, both covered:
   - *Wrong argument for the branch:* `playtest` on `public` or `live` on `playtest` stops (AC 10).
   - *Playtest sources leaking into a live tree* (a hook not stripped by `live_source`, or a stray `playtest.js`): not detectable from the git state. That is D5 (5.8).
8. **Cross-channel guard D5 (open).** The N73/N75 master plan (`database/docs/superpowers/plans/2026-11-25-names-check-and-playtest-validator-master-plan.md`, 3.2 and section 8) scopes D5 to N74 with "default yes", still open for burnclouds. This plan's recommendation: **yes, in N74, in two places**:
   - (a) In `make-deploy.sh`, when `channel = live` (including detached and scratch live builds), a pre-write check in the block at lines 59-78 that `$build/app` has no `playtest.js` and no `build-channel.js`. Today these appear only in the playtest build (verified: `deploy/playtest/app` has both, `deploy/app` has neither).
   - (b) In `deploy-contents.test.js`, a live-only rule. `problems()` is shared by both channels and the playtest tree must keep those files, so the rule goes in `checkDeploy()` for `live` only (or as a parameter of `problems`), with a planted test in the N73 style that plants into `tmp/app` and asserts `live` fails and `playtest` stays clean, plus the reverse (planted in the playtest tree only: both clean). This runs in CI before every publish, the only guard that sees a bad tree arriving by merge.
   - Not included: scanning file contents for `AwanaBuildChannel` or `PLAYTEST:` markers. The filenames are the clear signature; a content scan risks false hits.
   - **[burnclouds]** decide D5: (a) and (b), (a) only, or neither.
9. **Inherited `GIT_DIR` / `GIT_WORK_TREE`.** Unset at the top (3.2), tested by AC 15.
10. **Symlinked paths.** `--show-toplevel` returns the real path, so compare with `pwd -P`. The test copies live under `os.tmpdir()`, which can be a symlink on some systems. The same applies to resolving the scratch folder.
11. **`set -e`.** `git symbolic-ref` fails on a detached HEAD; that must be caught (`if ! branch=$(...)`) so the script prints its own `STOP:` instead of dying silently.
12. **Exit code for a usage error.** 1, like every other `STOP:`, so the existing `code === 1` pattern holds.
13. **`deploy/playtest` with an ignored manifest and icons.** Outside N74, noted for burnclouds: `git status --ignored` shows `deploy/playtest/app/manifest.json`, `icon-192.png`, `icon-512.png` and `try/` as ignored, because `.gitignore` whitelists those only under `deploy/app/`. If that is unintended, the committed playtest tree that Pages publishes lacks them. **[burnclouds]** decide whether that becomes its own item.

---

## 6. Test plan

### 6.1 Protect the worktree's uncommitted edits first

The worktree has uncommitted edits in `README.md`, `dev/app/test/deploy-contents.test.js` (N73) and `deploy/playtest/app/*` (including `backlog.html`). A real run of `make-deploy.sh` in the worktree would `rsync --delete` over `deploy/playtest/app` and destroy them.

- **Never run `sh make-deploy.sh` (or `./make-deploy.sh`) in the worktree** during N74, with or without an argument or flag. All builds happen in temp copies made by the tests. A detached-flag build in the worktree would also append to the worktree's `docs/handoff.md`.
- Do not run the full suite. Do not run `service-worker-browser.test.js` (it builds in a temp copy, but it is a browser test and needs the owner's confirmation like the full sweep).
- Before and after each checkpoint, record a fingerprint in the scratchpad, not in the repo:
  ```sh
  cd <worktree>
  { git diff -- deploy/playtest/app README.md dev/app/test/deploy-contents.test.js docs/handoff.md; find deploy -type f -print0 | sort -z | xargs -0 sha256sum; } | sha256sum
  ```
  The value must be identical before and after. Any difference: stop and report; do not try to restore.
- The tests below only read `deploy/` (deploy-contents) or copy `dev/`, `BACKLOG.md` and `version-history.html` into temp folders (make-deploy). Neither writes to the worktree.

### 6.2 Changes to `make-deploy.test.js`

- `run(tmp, ...args)`: spawn `sh make-deploy.sh ...args`, with `GIT_DIR` and `GIT_WORK_TREE` removed from the env.
- Every existing call (`deployCopy` template at line 27 and every test) passes `'live'` explicitly.
- A helper `gitCopy(branch, { detach })`: clones `deployCopy()`, then `git init -q -b <branch>`, `git add -A`, `git -c user.email=test@example.invalid -c user.name=test commit -q -m test` (the identity pattern from `deploy-stamp.test.js:8`), and optionally `git checkout -q --detach`. Invented branch names only.
- Scratch folders are made with `fs.mkdtempSync` under `os.tmpdir()`, outside the copy, and removed with the other temp folders.
- If the release note is a file in the copy (default `docs/handoff.md`), the template copies or creates a stub with invented text; the test reads it back from the copy.

New tests, in the "Task 4" style (`code === 1`, a `STOP:` fragment, `sum(tmp) === before`), or the positive pattern where noted:

| Test | AC |
|---|---|
| no argument is refused and deploy/ is unchanged | 1 |
| bad arguments and flags are refused (one test, seven runs) | 2 |
| no argument on a first deploy creates no deploy/ folder | 3 |
| a feature branch without --scratch is refused for live and for playtest | 4 |
| a feature branch with --scratch builds a marked tree outside deploy/, deploy/ unchanged (positive) | 5 |
| --scratch into, at or above deploy/, or through a symlink into it, is refused (one test, several runs) | 6 |
| a detached HEAD without the flag is refused for live and for playtest | 7 |
| --allow-detached without a channel is refused and writes no release-note line | 8 |
| live and playtest with --allow-detached build their own target only, stamp the full SHA, and add one release-note line (positive) | 9 |
| a detached build refused later (planted non-code file) writes no release-note line | 9 |
| live on playtest and playtest on public are refused | 10 |
| playtest on branch playtest leaves deploy/app byte-identical (positive) | 11 |
| live on branch public builds the same live tree as the no-git copy, with no feature or detached markers (positive) | 12 |
| a flag in the wrong state is refused | 13 |
| a no-git copy says the channel came from the argument | 14 |
| a copy inside another repository, and an inherited GIT_DIR, take no branch from outside | 15 |
| (D5a, if accepted) a live candidate holding playtest.js is refused before writing | 17a |

For AC 12, the reference is the template copy built with `live` and no git (today's behaviour, since the argument changes nothing else); compare every file under `deploy/` with the `app-source` line removed from `index.html`.

Cost: make-deploy.test.js already takes about 90 s. Refusals exit before the build and are near-instant. Successful builds (AC 5 x2, 9 x2, 11, 12, 14, 15) add a few seconds each; Astra may combine cases to keep the file under about 3 minutes and brings it back if it cannot.

### 6.3 Changes to `deploy-contents.test.js` (only if D5b is accepted)

- A live-only problem `'playtest file in the live tree: <name>'` from `checkDeploy()`.
- A planted test per file (`playtest.js`, `build-channel.js`) that plants into `tmp/app`, asserts `result.live` has the problem and `result.playtest` is empty.
- A test that plants both into `tmp/playtest/app` and asserts both channels are clean.
- The committed-tree tests (`liveName`, `playtestName`) keep their exact names and stay green.
- This file holds the N73 work uncommitted. Edit only by adding; do not reformat or reorder N73's code. **[burnclouds]** decides whether D5b waits until N73 is committed (recommended, so each item's diff stays separate).

### 6.4 Closest-test commands (from the worktree; never the full suite)

```sh
cd <worktree>/dev/app && node test/make-deploy.test.js         # about 90 s
cd <worktree>/dev/app && node test/make-deploy-channel.test.js # channel, scratch and detached builds
cd <worktree>/dev/app && node test/deploy-contents.test.js     # only if D5b is in
cd <worktree>/dev/app && node test/deploy-stamp.test.js        # stamp-source.sh is unchanged; confirms nothing regressed
cd <worktree> && sh dev/tools/run-tests.sh --node-only make-deploy   # both files through the runner, to check the summary line
```

The `--node-only deploy-` filter runs `deploy-contents` and `deploy-stamp` together. Do not run `run-tests.sh` without a filter.

`service-worker-browser.test.js` needs its one-line change (`sh make-deploy.sh live`) but cannot run in this sandbox (no Chromium). Sonnet checks the diff only; the browser run waits for the full sweep, which needs the owner's confirmation.

---

## 7. Handoff notes for Astra

**Files to touch (in the playtest worktree):**
- `make-deploy.sh`: replace lines 5-11 with the argument and flag parsing (3.1), the git classification and channel map (3.2), the scratch-folder check (3.4) and the detached-flag handling (3.5). Add the two markers (`app-build-kind` and the feature cache prefix next to lines 121-123; `app-detached` next to the `stamp-source.sh` call at lines 98/100) and the release-note append after line 126. The comment on line 2 gains the usage lines. If D5a is in, add the live-only filename check inside the pre-write block (lines 59-78). Nothing else.
- `dev/app/test/make-deploy.test.js`: `run()` with arguments and a clean env, `'live'` on every existing call, `gitCopy()`, the new tests in 6.2. Update the header comment (lines 1-3).
- `dev/app/test/service-worker-browser.test.js`: line 10, add `live`.
- `dev/app/test/deploy-contents.test.js`: only if D5b is accepted and only after burnclouds says whether to wait for N73 (6.3).
- Docs (one line each, after the code is green): `AGENTS.md` line 19; `README.md` lines 22, 235 and 391, which should also mention the scratch and detached forms. `README.md` carries an uncommitted N73 edit at line 345: change other lines only, and check that `git diff README.md` still shows that hunk afterwards.
- `BACKLOG.md` (N74 Stage line and tick) and `docs/handoff.md`: at the checkpoint, per the Workflow section. N74 is not in `OPEN` in `dev/app/test/backlog-open-items.test.js` (verified); do not add it.

**Files to leave alone:**
- `deploy/` entirely, including the uncommitted `deploy/playtest/app/*` and `backlog.html`. Nothing in N74 regenerates `deploy/`. If a step seems to need a rebuild, stop and bring it back.
- `.github/workflows/pages.yml` (N78), `dev/tools/stamp-source.sh`, `dev/tools/run-tests.sh` and `run-one-test.sh` (N79), and the release-id and version checks at lines 47-78 (except pointing them at the scratch target, and D5a).
- The `public` branch and its `make-deploy.sh`; the main `database/` checkout.
- Any real-data folder or file. Every fixture, branch name and release-note line in the tests is invented; test identities use `example.invalid`.

**Bring back rather than decide:**
- D-A (env-var form), D-B (no-git allowance), D-E (scratch folder inside the repository), D-F (release-note file), D-G (ancestry check), and D5 with its timing.
- Any marker beyond the three in 3.4 and the one in 3.5, or any marker that changes other bytes of the build.
- Any wording that drops the `STOP:` prefix, or an exit code other than 1.
- Any finding that the live output differs from today's for an allowed live build (AC 12). That is a release finding: send it to Opus.
- Any doubt about symlink handling in the scratch check, or about `rsync --delete` following links out of the scratch folder.
- If the test file's run time grows past about 3 minutes.

**Process:** commit only when burnclouds asks; no push; names check (N75) on the plan and the diff before any staging; full sweep only before a commit and only after burnclouds confirms.

---

## 8. Decisions

**Decided by burnclouds, 2026-11-25:**
- **Feature branches** (replaces old D-C): refused for `deploy/`. They may build only to a scratch folder outside `deploy/`, and the output is marked as a feature-branch build. Nothing on a feature branch can write to `deploy/` or change the live or playtest site (3.4).
- **Detached HEAD** (replaces old D-D): refused without an explicit override flag. The flag requires the channel argument, stamps the output with the commit SHA, and writes a line naming the SHA and channel to the release note (3.5).

**Still open:**
- **D-A [burnclouds].** Argument only (`sh make-deploy.sh live`), or also an environment variable? Default: argument only.
- **D-B [burnclouds].** A copy with no git (the test copies) builds with an explicit argument. Default: allowed, with a `NOTE:` line. The alternative (refuse, and make every test `git init` its copy) is stricter but slower and changes the service-worker test too.
- **D5 [burnclouds].** "No playtest files in live" guard in N74: (a) in the builder, (b) in the CI validator. Recommendation: both. Also: does (b) wait until N73 is committed? Recommendation: yes.
- **D-E [burnclouds].** May a scratch folder sit inside the working tree (outside `deploy/`)? Default: no, it must be outside the repository.
- **D-F [burnclouds].** Which file is "the release note" for the detached-build line? Default: `docs/handoff.md`, under `Detached builds`.
- **D-G [burnclouds].** Should `--allow-detached` also require the commit to be reachable from the channel's branch? Default: no.
- **[burnclouds]**, separate from N74: the playtest manifest, icons and `try/` are git-ignored under `deploy/playtest/app` (5.13). Should that be a new item, or is it intended?
- **[burnclouds]**, for awareness: after N74, plain `sh make-deploy.sh` no longer builds anything; the docs and the release steps change to `sh make-deploy.sh live`.

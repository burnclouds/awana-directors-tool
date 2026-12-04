# Master plan: N75 (names check before any push) and N73 (content validator on the playtest channel)

Stage 1 (Opus), 2026-11-25, revised the same day with the owner's answers to D1, D2, D4 and D6 (section 8). Input for Astra (stage 2). Untracked; contains no real names, club details or real file paths. Do not commit it without running the names check on it (it is itself one of the untracked files N75 covers).

Steps marked **[burnclouds]** need the real data file, which no agent opens or reads. Agents build and test only with the invented TEST fixture.

Branch checked: `public` at `ff445aa` (the branch pushed as `main` and published by Pages). The `playtest` branch (`9a46d8f`) has a different `make-deploy.sh` and `pages.yml`, but `dev/app/test/deploy-contents.test.js` and `dev/tools/check-docs-for-names.js` are identical on both branches.

---

## 1. Goals, non-goals, dependency

### N73: content and privacy validator on both channels

**Goal.** `dev/app/test/deploy-contents.test.js` runs every check it runs today on the live tree (`deploy/app`) on the playtest tree (`deploy/playtest/app`) as well: the file allowlist, the TEST-name rule in `try/`, `fake: true` on `try/` JSON, the e-mail invented-domain rule, the 555-01xx phone rule, the `drive-config.js` secret check and the unstamped `sw.js` check. A planted problem in the playtest tree makes the test file exit 1 and names the playtest channel.

**Non-goals.**
- No change to `make-deploy.sh` (N74 owns branch/channel selection; N80 owns build-then-replace).
- No change to `pages.yml` (N78) or the test runner's skip precedence (N79).
- No new rule content: the regexes and allowlist stay as they are (see D3 for the optional widening).
- No regeneration of `deploy/`: this is a test-only change.
- Not a fix for the `.gitignore` gap described in 2.4 (decision D1 for burnclouds; separate item if accepted).

### N75: names check before any push, including untracked files

**Goal.** Before any commit that will be pushed, and before every push, `check-docs-for-names.js` runs against the owner's real data file and covers (a) every tracked file, including any staged version that differs from the working copy, and (b) every untracked, not-ignored file that a broad `git add` would pick up (today that includes the three 2026-11-23 plans). The tool gains an `--untracked` option for (b) (D2, accepted), fails closed on a missing or unreadable data file without printing its path, and the local pre-push hook runs it on the exact commit being pushed, taking the data path from an environment variable (D6, accepted). Each run is recorded (no names, no path) in the deploy record, which for now is `docs/handoff.md` plus the release prep note (D4, accepted).

**Non-goals.**
- No real data file, path or name enters the repository, the plan, the handoff note, any test, any hook log or any tool output.
- No rewriting of public history (the owner's standing decision on the old public commit).
- No scanning of git-ignored local files (`BACKLOG-add.md`, the screenshots folder) unless a file is named explicitly with `--include`: they are never published and may legitimately hold names.
- No CI step: the real data file never goes to GitHub, so CI cannot run this check. Recording deploy checks in CI is N78.
- Not the playtest demo folder, manifest and icons gap (2.4): that is N89.
- No pre-commit hook (see 3.3, "Why not a pre-commit hook").

### Dependency

N73 needs no real data and can go to Astra now. N75's tool change (`--untracked`, `--include`, staged-blob scan, fail-closed data read) is built and tested by agents with the invented TEST fixture, exactly like the existing `check-docs-for-names.test.js`. N75's runs on real data and the hook edit are **[burnclouds]** steps. The two items touch different files and can be built in either order. Neither blocks the other; both should be done before the next push.

---

## 2. Current behavior (verified 2026-11-25)

### 2.1 The validator covers only `deploy/app`

- `dev/app/test/deploy-contents.test.js:13-35` `problems(app)` walks one folder. Rules apply per file relative to that folder: outside `try/` only `.js .html .css`, `manifest.json` and `icon*.png|svg` (line 18); in `try/` only `*TEST*.json|csv` or `manifest.json` (line 19); `try/` JSON must parse and have `fake === true` (lines 20-23); `try/` text files may carry e-mails only at `example.com|org|net` or `.invalid` (lines 10, 26) and phone-shaped numbers only as `NNN-555-01xx` (lines 9, 27); `drive-config.js` must hold no `client_secret`, `refresh_token` or `-----BEGIN` (lines 30-31); `sw.js` must not hold `__RELEASE__`/`__SHELL__` (lines 32-33).
- Line 36 hard-codes `deploy/app`; line 37 is the single "clean" test and fails if the folder is missing.
- Lines 41-53: seven planted cases, each copying `deploy/app` to a temp dir (line 41) and calling `problems()` directly. None touches the playtest tree.
- The e-mail and phone checks apply only inside `try/` (the `inTry` guard on line 24), not to app code.
- I ran `problems()` on both trees, in the working tree and in a `git archive HEAD` export (the CI shape): all four return `[]` today. So the same function and allowlist already pass on playtest; the change is wiring, not rules.

### 2.2 The build checks only file names for playtest

- `make-deploy.sh:73` (public branch): `find deploy` excludes both `try/` folders and applies the code-file allowlist to everything else, including `deploy/playtest`.
- `make-deploy.sh:74`: `deploy/playtest/app/try` gets a name-only check (`*TEST*.json|csv`, `manifest.json`), guarded by `[ -d ... ]` (commit `e8bb934`, added because the folder is absent in CI). No `fake: true`, e-mail or phone check runs on it anywhere.
- `make-deploy.sh:36-39` checks `fake: true` only on the dev source JSON, before copying to live `try/`.
- On the playtest branch, `make-deploy.sh:5-11` picks the channel from the branch name, writing to `deploy/playtest` when on `playtest`; lines 124-126 run the same name-only checks on `$target`. (The unknown/detached fallback to live is N74.)

### 2.3 CI checks one channel and publishes both

- `.github/workflows/pages.yml:31-33`: the test job runs `run-tests.sh --node-only` with `AWANA_STRICT_DEPLOY=1`. `deploy-contents.test.js` is a Node test, so it runs there, but only on `deploy/app`.
- `pages.yml:60`: `upload-pages-artifact` uploads `path: deploy`, which holds both `deploy/app` and `deploy/playtest`.
- `.git/hooks/pre-push` (local, untracked) runs the same Node test set in a detached worktree of the exact commit before `public -> main`. It does not run the names check.

### 2.4 The committed playtest tree has no demo folder, manifest or PNG icons

- `.gitignore:7` (`*.json`), `:6` (`*.csv`), `:11` (`*.png`) ignore everything of those types; the exceptions on lines 22-26 name only `deploy/app/...`.
- `git check-ignore` confirms `deploy/playtest/app/manifest.json`, `deploy/playtest/app/icon-192.png`, `deploy/playtest/app/try/manifest.json` and the `try/` TEST JSON are ignored. `git ls-files deploy/playtest` lists only `.js .html .css` plus `icon.svg`.
- Consequence for N73: locally the playtest `try/` folder exists (ignored files), in CI and in the pre-push worktree it does not. The validator must pass in both shapes, and its `try/` checks have nothing to inspect on the published playtest channel until D1 is decided.
- Consequence outside N73: the published playtest page references `manifest.json` and `icon-192.png`, and `app.js` fetches `try/manifest.json`, so on Pages those are likely 404s ("Try it out" on playtest). Not verified live. See D1.

### 2.5 The names check reads tracked files only

- `dev/tools/check-docs-for-names.js:43`: the file list is `git ls-files -z` in `--root` (default: the repo). Untracked files are not scanned at all, so running it today does **not** cover the untracked plans N75 names.
- Line 44 `SKIP`: `dev/test-data/`, `deploy/app/try/`, `package-lock.json`. `deploy/playtest/app/try/` is not skipped, but its files are ignored and untracked, so it is never read. Tracked `deploy/app` and `deploy/playtest/app` scripts and pages are scanned (extensions on line 46: `md txt js html json csv`).
- Line 47 reads the working-tree copy, not the staged blob: a file staged and then edited is checked as edited.
- Default mode matches full-name pairs ("First Last", "Last, First") and adults' typed names (lines 28-35); `--strict` adds single non-dictionary words of 4+ letters; `--show` prints the line with the name masked as `[NAME]`. Output is file:line and counts only (lines 49-51). Exit 1 on any hit, 2 on usage or an empty roster.
- `dev/app/test/check-docs-for-names.test.js` tests it against a temp git repo using the invented TEST JSON as the "real" file (four tests, lines 26-42).
- Line 22 reads the data file with no guard. A missing path throws an uncaught `ENOENT` whose message and stack **print the path**, and exits 1, the same code as "names found". That is both a log leak and an ambiguous result; N75 fixes it (3.3).
- Lines 19-20: no data argument exits 2 with usage. Good; keep.
- Nothing stops the data file from sitting inside `--root`; with `--untracked` it could then be scanned and its repo-relative path printed.

### 2.6 Untracked, not-ignored files right now

`git status --short` on `public`: `docs/retired/BACKLOG-done-2026-11-25.md`, the three `docs/superpowers/plans/2026-11-23-*.md` files (confirmed not ignored with `git check-ignore`), the N73 implementation plan and this plan: six. N75's wording names three; the real scope is "every untracked, not-ignored file".

### 2.7a The local pre-push hook

`.git/hooks/pre-push` (30 lines, untracked): allows only `public -> main` and `playtest -> playtest`. For `public -> main` it checks out the pushed sha in a detached worktree (line 10), runs `AWANA_STRICT_DEPLOY=1 sh dev/tools/run-tests.sh --node-only` there with output to `$tmp.log` (line 15), and refuses the push on failure. It does not run the names check. The worktree holds only committed files, so untracked files can never be checked there.

### 2.7 Runner behavior that matters here

- `dev/tools/run-one-test.sh:19`: any log containing `SKIP: needs real files` is reported as a skip even when the exit code is nonzero (N79). The new code must never print that string.
- `backlog-open-items.test.js` has no entry for N73 or N75, so nothing to remove from `OPEN` when they close.

---

## 3. Design

### 3.1 N73: one shared `problems()`, called once per channel

**Choice: keep `problems(app)` unchanged and call it once per channel** (two `test()` lines), rather than one walk over `deploy/`.

Why: every rule in `problems()` is relative to an app folder (`try/` at its root, `drive-config.js` and `sw.js` at its root). A single walk of `deploy/` would have to re-derive each channel's `try/` path and would mix the two channels' problems into one message. Two calls keep the rules in one place, report which channel failed, and leave the seven existing planted cases valid as they are.

Shape (Astra fixes the exact lines):

1. Replace the hard-coded `real` (line 36) with a deploy root, defaulting to `<repo>/deploy`, overridable by an environment variable (proposed `DEPLOY_CONTENTS_ROOT`) used only by the subprocess negative test.
2. Add `checkDeploy(root)` returning `{ live, playtest }`:
   - `live`: `problems(root/app)`; a missing `root/app` is a problem (`'no deploy/app folder'`), as today.
   - `playtest`: if `root/playtest` does not exist, the string state `'absent'`; if `root/playtest` exists but `root/playtest/app` does not, a problem (`'deploy/playtest has no app folder'`) because the redirect page would point at nothing; otherwise `problems(root/playtest/app)`.
3. Two top-level tests:
   - `the committed deploy/ folder is clean` (keep this exact name for the live tree).
   - `the committed deploy/playtest folder is clean`: passes with an explicit `skip` line when `'absent'` (printed the way `release-consistency.test.js:6` prints `skip`, counted as passed, never the `SKIP: needs real files` marker).
   - Assertion messages prefix the channel (`playtest: <problem>`), added at the test level so `problems()` output and the planted `includes(expect)` checks stay unchanged.
4. Planted cases run per channel. Build each temp case from a temp deploy root: `tmp/app` copied from `deploy/app`, `tmp/playtest/app` copied from `deploy/playtest/app` when present, otherwise from `deploy/app` (so the negative tests always run, including in a checkout without a playtest tree). Plant into the channel under test, call `checkDeploy(tmp)`, and assert the problem appears under that channel and not under the other.
5. One subprocess negative test: copy the deploy root to a temp dir, plant a non-fake TEST JSON in `tmp/playtest/app/try/`, run `node deploy-contents.test.js` with `DEPLOY_CONTENTS_ROOT=tmp`, assert exit 1 and that the output contains `playtest:`. When the override variable is set, the script runs only the two clean-tree tests (no planted cases, no subprocess), so it cannot recurse.

### 3.2 Playtest allowlist versus live

**Same allowlist.** The playtest tree adds `build-channel.js`, `playtest.js`, `app-calendar-maker.js`, `calendar-safety.js`, `location-code.js`, `pc-registrations.js`, `planning-center*.js` and `signoff-review*.js`: all `.js`, all allowed by the existing rule. The probe in 2.1 shows `[]` on both trees. Do not add a channel-specific allowlist.

Optional cross-channel guard (decision D5, default: not in N73): fail if the live tree contains `playtest.js` or `build-channel.js`, the signature of a playtest build landing in live. It belongs with N74's negative tests.

### 3.3 N75: two checkpoints, one tool change, one hook change

N75 has two checkpoints, because untracked files and the pushed commit live in different places:

| Checkpoint | Where it runs | What it covers | Who |
|---|---|---|---|
| A. Before any commit meant for a push | the working tree | tracked files (working copy and staged blob) + untracked, not-ignored files (`--untracked`) | **[burnclouds]**, by hand |
| B. Every `public -> main` push | the pre-push detached worktree of the pushed sha | exactly the files being published | the hook, with **[burnclouds]**'s environment variable |

A catches the untracked plans before a broad `git add` ever stages them. B guarantees that nothing reaches `main` unchecked, whatever happened at A. Neither replaces the other: B cannot see untracked files, and A does not prove what the pushed commit holds.

**Tool change (D2, accepted).** In `dev/tools/check-docs-for-names.js`:

1. **`--untracked`.** File list = `git ls-files -z` (tracked) plus `git ls-files -z --others --exclude-standard` (untracked, not ignored; `--exclude-standard` applies `.gitignore`, `.git/info/exclude` and the global excludes file, the same rules `git add -A` uses). De-duplicate. Same extension filter (line 46) and same `SKIP` (line 44) for both sets: an untracked file under `dev/test-data/` stays skipped. Without the flag the file list is exactly today's.
2. **Git-ignored files are never listed.** Neither mode uses `--ignored`. There is no "scan all ignored files" option, by design (they may legitimately hold names and are never published).
3. **`--include <path>` (repeatable, optional).** Scans one named file even if it is ignored, untracked or outside the extension filter, for the case where burnclouds wants a specific ignored file checked before un-ignoring it. The path must resolve inside `--root`; otherwise exit 2 with a message that does not echo the path. Output uses the repo-relative path, as for any other file. `SKIP` does not apply to an explicitly included file.
4. **Staged blob.** For each tracked file whose index entry differs from the working copy (`git diff --name-only -z` in `--root`), also scan the staged content (`git show :<file>`) and label hits `<file> (staged)`. This covers the backlog's "staged diff" wording without changing the working-copy scan.
5. **Fail closed on the data file, without leaking its path.** Wrap the read and parse (line 22). Missing, unreadable, unparsable, or a roster with no names: print a fixed message (`cannot read the real data file (path not shown)` or the existing `no names found in that data file`) and exit 2. Never print `e.message` or a stack for this read. If the data file's real path resolves inside `--root` (compare `fs.realpathSync` results), exit 2 with `the real data file is inside the repository folder; move it out (path not shown)`.
6. **Exit codes.** 0 clean, 1 names found, 2 any usage or data-file problem. A caller (the hook) treats anything but 0 as "refuse".
7. **Summary line** reports the scope: `... (<P> name patterns checked, <T> tracked files[, <U> untracked files][, <S> staged copies][, <I> included])`. Counts only.

**Hook change (D6, accepted; burnclouds approves and applies the edit, since the hook is untracked local config).** In the `public -> main` branch of `.git/hooks/pre-push`, after the worktree is created and before or after the test run:

```sh
if [ -z "${AWANA_REAL_DATA:-}" ]; then
  echo "pre-push: AWANA_REAL_DATA is not set, so the names check cannot run. Push refused." >&2; <clean up worktree>; exit 1
fi
if ! ( cd "$tmp" && node dev/tools/check-docs-for-names.js "$AWANA_REAL_DATA" --root "$tmp" ); then
  echo "pre-push: names check failed or could not run. Push refused." >&2; <clean up worktree>; exit 1
fi
```

- **Why an environment variable:** the path then lives only in the owner's shell profile (or is typed per push), never in a tracked file and never in the hook text itself, so a copy of the hook shared for review leaks nothing. The alternatives are worse: a hard-coded path in the hook puts the path in a file that gets pasted into notes; a prompt breaks non-interactive pushes; a path in git config is readable by `git config -l` output that ends up in logs.
- **Fail closed:** unset variable, missing file and any nonzero exit all refuse the push. The only bypass is git's own `--no-verify`, which is the owner's explicit choice and is recorded as "names check skipped" in the deploy record if ever used.
- **No leak in logs:** the hook never echoes `$AWANA_REAL_DATA`; the names-check output goes to the terminal (counts and repo-relative file:line only), not into `$tmp.log`; the tool itself never prints the path (step 5). Do not run the hook with `sh -x`.
- **Scope in the hook:** default mode, no `--untracked` (the worktree has no untracked files), no `--strict` (it would block on invented single names in test tools). It uses the tool from the pushed commit, so the new failure handling applies once the tool change is committed; until then a missing file still refuses (nonzero), but may print the path. Apply the hook edit after the tool change lands.
- **Playtest pushes** (`playtest -> playtest`) are not published by Pages; the hook does not check them. burnclouds may extend it later.

**Why not a pre-commit hook.** It would need the data path for every commit, including local work commits, and it would still not see what the pushed commit contains. Checkpoint A by hand plus checkpoint B in pre-push covers the risk with one hook.

**Record format** (safe to paste: no names, no path):
`Names check <YYYY-MM-DD HH:MM>, HEAD <short sha>, checkpoint A|B, mode default[/strict], scope tracked[+staged][+untracked][+include <k>], <N> name patterns, <M> files, result clean | <k> hits resolved | skipped (--no-verify)`.
Goes in `docs/handoff.md` and in the release prep note for the push (the deploy record, D4). A CI record is N78.

---

## 4. Acceptance criteria

### N73

1. With the current committed `deploy/`, `node test/deploy-contents.test.js` (run from `dev/app`) exits 0 and prints an `ok` line for both `the committed deploy/ folder is clean` and `the committed deploy/playtest folder is clean`.
2. The same command passes on a clean export of the commit (no ignored files, so no `deploy/playtest/app/try`, `manifest.json` or PNG icons), e.g. a `git worktree add --detach` checkout, and with `AWANA_STRICT_DEPLOY=1`.
3. For each of the seven existing planted problems, a copy planted in the playtest tree is reported under `playtest` and not under `live`; the same planted in the live tree is reported under `live` and not under `playtest`.
4. A temp deploy root with a non-fake TEST JSON in `playtest/app/try/`, passed via the override variable, makes the test file exit 1, and the output names the playtest channel.
5. A deploy root with no `playtest/` folder: the live check runs; the playtest check prints a `skip` line and the file exits 0.
6. A deploy root with `playtest/` but no `playtest/app/`: the playtest check fails with a message naming the missing app folder.
7. A playtest tree with no `try/` folder passes.
8. The output never contains `SKIP: needs real files`.
9. `problems()` rules, regexes and messages are unchanged (existing planted expectations pass unedited); no file outside `dev/app/test/deploy-contents.test.js` and the README test-list line changes; `deploy/` is not regenerated.

### N75

Tool (agents verify with the invented TEST fixture):

10. `--untracked` reports a full name in an untracked, not-ignored file (e.g. an untracked `docs/plan.md` with a planted invented full name) by file:line, without printing the name, and exits 1.
11. `--untracked` on a clean untracked plan exits 0, and the summary counts it under untracked files.
12. Without `--untracked`, the same planted untracked file is not scanned (exit 0): existing behavior preserved.
13. A git-ignored file (temp repo `.gitignore`) with the planted name is not scanned with or without `--untracked` (exit 0).
14. `--include <that ignored file>` scans it and exits 1; `--include` of a path outside `--root` exits 2 and does not print the path.
15. An untracked file under `dev/test-data/` is skipped with `--untracked`, as tracked ones are.
16. A tracked file whose staged version holds the planted name but whose working copy is clean is reported as `<file> (staged)` and exits 1; the reverse (clean staged, dirty working copy) is reported without the label and exits 1.
17. A missing data path, a directory, an unparsable file and a roster with no names each exit 2, and the output contains neither the supplied path nor a stack trace. (Test with a temp path that carries a unique marker string and assert the marker is absent from stdout and stderr.)
18. A data file placed inside `--root` exits 2 with the "inside the repository" message, path not shown, with and without `--untracked`.
19. The existing four tests in `check-docs-for-names.test.js` pass unchanged, and the output never contains `SKIP: needs real files`.

Hook (burnclouds verifies after applying the edit; agents may verify a copy of the hook in a temp repo with the TEST fixture):

20. `public -> main` push with `AWANA_REAL_DATA` unset is refused with the "not set" message.
21. With `AWANA_REAL_DATA` pointing at a missing file, the push is refused and the output does not contain the path.
22. With a planted name in the pushed commit, the push is refused; with a clean commit, it proceeds to (or after) the test run as today.
23. `$tmp.log` never contains the data path or names-check output.

Process **[burnclouds]**:

24. Before the next commit that will be pushed, checkpoint A runs with `--untracked` and covers the three 2026-11-23 plans; result clean (or hits resolved and a clean rerun); record line in `docs/handoff.md` and the release prep note (D4).
25. The next push passes checkpoint B; its record line is in the same two places.
26. No real name, real data path or club detail appears in any tracked file, test, plan, hook log or record line.

---

## 5. Edge cases

- **Missing playtest directory** (a checkout or a future deploy without the channel): skip line, not failure (AC 5). Under `AWANA_STRICT_DEPLOY` the behavior is the same: absence publishes nothing, so there is nothing to protect. Astra: bring back if you see a reason to require it under strict.
- **Partial tree**: `deploy/playtest/` exists without `app/` fails (AC 6); `deploy/playtest/app/` exists without `try/` passes (AC 7). This mirrors the `[ -d ]` guard added in `e8bb934` without repeating its silent-skip shape for the app folder itself.
- **CI and pre-push shape**: ignored files (playtest `try/`, `manifest.json`, PNG icons) are absent there and present locally. Tests must pass in both shapes and must not assume either (AC 2). Planted cases create `try/` with `mkdirSync(..., { recursive: true })`, as today.
- **Playtest build with no demo folder** at all: passes; nothing in `problems()` requires `try/` or `manifest.json`.
- **Demo files**: every JSON in either `try/` (except `manifest.json`) must parse and be `fake: true`, not just the one the build picked by sort order (N81). The `try/manifest.json` is exempt from the fake check, as today.
- **Invented-domain rule**: only `example.com|org|net` and `.invalid` pass. `.test` and `.example` are reserved TLDs but are not allowed; do not widen in N73.
- **Phone rule**: only the `NNN[-. ]NNN[-. ]NNNN` shape is detected, so `(614) 555-…`, `+1 …` and ten bare digits are not. Any area code passes with `555-01xx` (the reserved fictional range); `555-1234` style numbers fail by design. A fixture that needs another number changes the fixture, not the rule. Dates (`2026-11-25`) and version strings do not match.
- **Legit phone-like numbers outside `try/`**: app code in both trees holds two invented `555-01xx` numbers and `example.com` addresses; they are outside `try/`, so not checked today, and they would pass if D3 widened the scope.
- **Temp copies**: planted files go only to `os.tmpdir()` copies, removed in `finally`; never write into the repo's `deploy/`.
- **Subprocess recursion**: guarded by the override variable (3.1 step 5).
- **N75, staged vs working tree**: the working copy is always scanned; a staged blob that differs is scanned too and labelled (AC 16). A file staged and then deleted from the working tree: scan the staged blob only. An intent-to-add (`git add -N`) file is tracked with an empty blob: scan the working copy.
- **N75, untracked and git-ignored**: `--others --exclude-standard` honours `.gitignore`, `.git/info/exclude` and the global excludes file. A file ignored only by the owner's global excludes is therefore not scanned, but a broad `git add` would not stage it either, so the two agree. A file that is both tracked and matched by `.gitignore` is tracked and is scanned.
- **N75, untracked directories**: `--others` lists files inside untracked directories individually (no `--directory`), so a new untracked `docs/...` folder is covered. Nested git repositories are listed as a directory and not entered; note in the tool header.
- **N75, file names with spaces or non-ASCII**: use `-z` for every listing (already the case on line 43) and `core.quotePath` is irrelevant with `-z`.
- **N75, unreadable or binary untracked file**: skipped silently as today (line 47 `catch`); only the listed extensions are read anyway.
- **N75, data file inside the repo**: refused (AC 18), so the roster file can never be scanned as a document or have its repo-relative path printed.
- **N75, data path in logs**: the tool never prints it (AC 17); the hook never echoes it; shell history may hold it if burnclouds types it per push, which is outside the repository and acceptable.
- **N75, hook without the new tool**: the pushed commit's tool is used; before the tool change is committed a missing file still refuses the push but may print the path. Apply the hook edit after the tool change lands (3.3).
- **N75, `--no-verify`**: bypasses every hook; allowed only as the owner's explicit choice and recorded as skipped.
- **N75, invented names equal to real ones**: default mode needs a full-name pair, so invented single names in tests do not hit; `--strict` will hit in test tools (documented in the tool header). Use `--strict --show` only on the untracked prose set.
- **N75, already-pushed snapshots**: 1.51.18 onward went out unchecked. Checking HEAD does not cover earlier pushed commits; see section 9, step 7.

---

## 6. Test plan

**Add (N73), all in `dev/app/test/deploy-contents.test.js`:**
- playtest clean-tree test (AC 1); seven planted cases per channel with channel attribution (AC 3); subprocess exit-1 test (AC 4); absent playtest (AC 5); playtest without `app/` (AC 6); playtest without `try/` (AC 7).

**Add (N75), in `dev/app/test/check-docs-for-names.test.js`**, using the existing temp repo and invented TEST data (never the real file):
- untracked plan with a planted full name: hit with `--untracked` (AC 10), no hit without (AC 12);
- clean untracked plan: passes with `--untracked`, counted as untracked (AC 11);
- ignored file with the name: no hit either way (AC 13); `--include` hits it; `--include` outside root exits 2 without the path (AC 14);
- untracked file under `dev/test-data/`: skipped (AC 15);
- staged-dirty / working-clean and the reverse (AC 16);
- missing path, directory, bad JSON, empty roster: exit 2, marker string absent from output, no stack (AC 17);
- data file copied inside the temp repo: exit 2, path not shown (AC 18).
Each new test leaves the temp repo as it found it (remove planted files, `git reset`), so the four existing tests still run in their order.

**Hook check (agent-safe):** copy the edited hook into a throwaway temp repo with a fake `public` branch and a bare remote, set `AWANA_REAL_DATA` to the TEST fixture, and push: unset (refused), missing (refused, no path in output), planted name (refused), clean (allowed) (AC 20-23). Never against the real remote. **[burnclouds]** repeats the clean case on the real push.

**Negative proof for N75 (Sonnet, stage 4):** drop the `--others` listing and confirm AC 10 goes red; add `--ignored` and confirm AC 13 goes red; print `e.message` in the data-read catch and confirm AC 17 goes red; revert each.

**During work (closest test only):**
- `cd dev/app && node test/deploy-contents.test.js`
- `cd dev/app && node test/check-docs-for-names.test.js` (N75)
- or `sh dev/tools/run-tests.sh deploy-contents` / `sh dev/tools/run-tests.sh check-docs`

**Negative proof (Sonnet repeats at stage 4):** temporarily break the wiring (point the playtest channel at the live folder, or drop the playtest call) and confirm AC 3 and AC 4 tests go red; revert. For N75, see "Negative proof for N75" above.

**Clean-checkout proof (Sonnet):** `git worktree add --detach <tmp> HEAD` (after a local commit only if burnclouds asked for one; otherwise `git archive HEAD` plus the changed test file copied in), then run the test there, with and without `AWANA_STRICT_DEPLOY=1`. Remove the worktree after.

**Before a commit, only after burnclouds confirms:** `sh dev/tools/run-tests.sh --node-only`, then `AWANA_STRICT_DEPLOY=1 sh dev/tools/run-tests.sh --node-only` (what CI and pre-push run), then the full suite `sh dev/tools/run-tests.sh` (browser tests may skip without Playwright). Then the names check (section 9). The full suite is never run without the owner's go-ahead.

`make-deploy.test.js` and `release-consistency.test.js` are not affected; run them only if a change strays outside the test file.

---

## 7. Handoff notes for Astra

**Files to touch:**
- `dev/app/test/deploy-contents.test.js` (N73; whole change lives here).
- `README.md:339`: the test-list line should say the check covers both channels.
- `dev/tools/check-docs-for-names.js` (N75): header lines 2-10 (describe `--untracked`, `--include`, the staged scan, exit 2 on data problems, "path never printed"); flags lines 15-20; guarded data read line 22 plus the inside-root check; file list line 43 (tracked, untracked, staged, included); summary line 51.
- `dev/app/test/check-docs-for-names.test.js` (N75): the tests in section 6.
- `docs/handoff.md`: a short "Names check" paragraph with the record format and the two checkpoints, no path. AGENTS.md wording on the names check only if burnclouds asks; otherwise propose the line in the stage 2 report.
- The hook edit in 3.3 as a **proposed diff in the report**, not applied: burnclouds applies it.
- `BACKLOG.md` (tick N73 with date, version and test name) only after stage 4 passes; the working copy has uncommitted edits, so edit only the N73/N75 lines. N75 is ticked only after AC 24 and 25 are met by burnclouds.

**Leave alone:** `make-deploy.sh` (N74, N80), `.github/workflows/pages.yml` (N78), `dev/tools/run-tests.sh` and `run-one-test.sh` (N79), `.gitignore` (N89), `deploy/` (no regeneration), `dev/app/drive-config.js` (stays empty), `deploy-config/`, `backlog-open-items.test.js` (no N73/N75 entry), `.git/hooks/pre-push` (burnclouds applies the 3.3 edit), the State block in `BACKLOG.md` (N76; it lags the git log, which shows a 1.51.21b live build).

**Privacy rules for Astra and Sonnet on N75:** never open, list or read the real-data folder; never ask for its path in a file or log; use only `dev/test-data/` TEST fixtures and temp copies; marker-string tests stand in for "the path is not printed".

**Branch:** base the work on `public`; it is what Pages publishes. The test file is identical on `playtest`, so the change merges forward cleanly; Astra checks that `playtest-channel.test.js` (playtest branch only) does not rely on the old single-folder shape.

**Bring these back to Opus, do not decide:**
- any change to `problems()` rules, regexes or messages;
- requiring the playtest tree under `AWANA_STRICT_DEPLOY` instead of skipping;
- a different override mechanism than an environment variable, or exporting `checkDeploy` as a module (the test file is a script today);
- anything that would touch `make-deploy.sh`, `pages.yml`, `.gitignore` or the runner;
- N75 flag names or semantics that differ from 3.3 (e.g. any mode that lists ignored files, or dropping the staged scan);
- any change to the existing default-mode output format beyond the summary counts;
- a pre-commit hook, or running the names check in CI.

---

## 8. Open questions for burnclouds

Decided 2026-11-25:
- **D1.** Yes, a real gap; tracked as **N89**, not part of N75 or N73.
- **D2.** Yes: `--untracked`, as designed in 3.3 (with `--include`, staged scan, fail-closed read).
- **D4.** Deploy record = `docs/handoff.md` plus the release prep note; CI recording is N78.
- **D6.** Yes: pre-push runs the names check, path from `AWANA_REAL_DATA`, fail closed (3.3).
- Real-data path: likely the current export; **[burnclouds]** confirms it at run time before the first run. No agent opens that folder.

Still open (short):
- **D3.** Widen the e-mail and phone checks to all text files in both trees? Default no.
- **D5.** "No playtest files in live" guard in N74? Default yes.
- **Q1 (answered 2026-11-25).** The real data file exists only in Google Drive. This development machine holds a local copy, which must stay outside `deploy/` and every committed directory. A machine without that copy cannot run the names check; the pre-push hook is therefore required only where the copy and `AWANA_REAL_DATA` are present. burnclouds pushes from that machine. Open: whether another machine should be blocked or only warned (default: blocked, since `--no-verify` is the explicit bypass).
- **Q2.** Keep `--include` (explicit check of one ignored file), or drop it to keep the tool smaller? Default keep.

---

## 9. What to do with N75 (all steps **[burnclouds]** unless marked)

From `database/`, with the real data file kept outside the repository (written below as `REAL`; never paste the path into a tracked file). Optionally `export AWANA_REAL_DATA=REAL` in the shell profile, and use `"$AWANA_REAL_DATA"` in place of `REAL`.

**Now, before the tool change lands (interim):**

0. **[burnclouds]** Confirm the real-data path (likely the current export).
1. List the untracked set: `git status --short | grep '^??'`. Today: six files, including the three 2026-11-23 plans.
2. Tracked files: `node dev/tools/check-docs-for-names.js REAL`. Note the pattern and file counts from the last line. If the path is wrong, today's tool prints it in an error: run this step in a terminal only, not into a saved log.
3. Untracked files, without touching the repo's index:
   ```sh
   t=$(mktemp -d); git -C "$t" init -q
   git ls-files -z --others --exclude-standard | xargs -0 -I{} sh -c 'mkdir -p "$1/$(dirname "$2")" && cp "$2" "$1/$2"' _ "$t" {}
   git -C "$t" add -A
   node dev/tools/check-docs-for-names.js REAL --root "$t"
   node dev/tools/check-docs-for-names.js REAL --root "$t" --strict --show   # eyeball single-name hits; names are masked
   rm -rf "$t"
   ```
4. Resolve every hit (replace with a role or an invented TEST name), then rerun steps 2-3 until both exit 0.
5. Record one line per run in `docs/handoff.md` using the format in 3.3; add the same line to the release prep note for the next push (D4).
6. Do not `git add` any of the untracked files until step 3 is clean for them.

**After the tool change is built (agents, TEST fixture only) and burnclouds has asked for the commit:**

8. **[burnclouds]** Checkpoint A: `node dev/tools/check-docs-for-names.js REAL --untracked` (replaces steps 2-3), then `--untracked --strict --show` to eyeball single-name hits. Resolve, rerun, record.
9. **[burnclouds]** Apply the 3.3 hook edit to `.git/hooks/pre-push` (from the proposed diff in Astra's report), set `AWANA_REAL_DATA`, and confirm a dry check: `AWANA_REAL_DATA= git push --dry-run ...` is refused by the hook. (Git runs pre-push on `--dry-run`; if it does not on this git version, use the temp-repo hook check in section 6.)
10. **[burnclouds]** Push as usual; checkpoint B runs in the hook. Record the line.
11. **[burnclouds]** Optional, for the pushes that went out unchecked: for each release commit on `origin/main` since 1.51.18, `git worktree add --detach "$t" <sha>`, run step 2 with `--root "$t"`, then `git worktree remove "$t"`. A hit there means a name is in public history; bring it to Opus before acting, given the standing decision not to rewrite public history.

# N75 names check implementation plan

Implement master plan §3.3 on `public`. The two files below match the current `playtest` worktree, so these pre-edit line ranges apply to both. D2 approves `--untracked`; keep repeatable `--include` per the Q2 default. Agents use the invented TEST fixture and scratch files derived from it for all checks.

## Checker changes

| Pre-edit range | Change |
| --- | --- |
| `dev/tools/check-docs-for-names.js:2–10` | Document the new flags, both tracked copies, exclusions, nested repositories (Git lists them without descending), fixed data errors, and exit codes 0 (clean), 1 (hits), 2 (usage or data problem). |
| `dev/tools/check-docs-for-names.js:15–22` | Parse one data operand and the existing flags plus `--untracked` and repeatable `--include <path>`. Keep `--root` defaulting to the script's repository. Reject missing operands and invalid arguments with fixed usage text. Resolve the root and data path with `fs.realpathSync` before the data read and use `path.relative` for component-aware containment, including equality. Refuse a data path inside the root, and handle missing, unreadable, or unparsable data with the fixed §3.3 diagnostics. Never print exceptions, argument values, or the data path. Validate explicit includes against the canonical root as well, including symlink targets, and report them by repo-relative path. |
| `dev/tools/check-docs-for-names.js:23–41` | Keep the match and mask rules and the existing no-names exit 2. Keep data-derived preparation under the sanitized error boundary so a malformed roster that throws during extraction cannot print a stack or data. |
| `dev/tools/check-docs-for-names.js:43–50` | Read NUL-delimited tracked paths from `git ls-files -z` and, with `--untracked`, add `git ls-files -z --others --exclude-standard`. Deduplicate working-copy paths and apply the existing extension and `SKIP` filters. Explicit includes bypass both filters and still use the shared line scanner. Intersect tracked candidates with `git diff --name-only -z` (index vs. working copy) and scan the index blob via `git show :<file>` as a second input labelled `<file> (staged)`. A deleted working copy must still reach the index scan. An intent-to-add file is scanned via its working copy even if there is no stage-0 blob. Pass Git arguments directly and preserve masking and file:line output. |
| `dev/tools/check-docs-for-names.js:51–52` | Keep result wording and hit totals. Add the §3.3 count-only scope summary to clean and hit results with tracked counts, untracked when enabled, staged copies scanned, and explicit includes when supplied. An include overlapping an ordinary candidate contributes only one working-copy scan. |

## Closest tests

In `dev/app/test/check-docs-for-names.test.js:10–24`, reuse the invented TEST fixture, temp Git repo, and spawn helper. Allow a per-run data operand, check for subprocess startup errors, and use a shared stdout/stderr check for redaction and AC 19's forbidden runner marker. Preserve the four original cases at lines 26–45. Insert the cases below before teardown at lines 46–48, using `try`/`finally` to restore the clean baseline, index, ignore rules and scratch files. Put bad-data probes in a sibling scratch directory outside `--root`; copy the TEST fixture into the temp repo only for the explicit rejection case.

| AC | Case and assertions |
| --- | --- |
| 10, 12 | Plant a full name drawn from the TEST fixture on line 2 of an untracked Markdown file in a new directory. With `--untracked`, assert exit 1 and repo-relative file:line, with the name absent. Without it, assert exit 0 and no report for that file. |
| 11 | Add a clean untracked Markdown file. Assert exit 0 and `1 untracked files` in the scope summary. |
| 13, 14 | Ignore a file containing the planted name. Assert exit 0 in default and untracked modes. Include it explicitly and assert exit 1 with repo-relative file:line. In the same run, repeat the flag for a fixture under `dev/test-data/` and one with a nonstandard extension, and assert each hit. For an outside-root include, assert exit 2 and no supplied path or unique marker in either stream. |
| 15 | Plant a hit in an untracked file under `dev/test-data/`. Assert exit 0 with `--untracked` and no report for that file. |
| 16 | Stage a hit then overwrite with clean content. Assert exit 1, the staged line and label, and no working-copy hit. Reverse the contents and assert exit 1 with the working-copy line only. Also exercise a staged hit with the working copy deleted and a working-copy hit after intent-to-add. |
| 17 | Use distinct marker paths for a missing file, directory, invalid JSON, and a valid TEST season with no names in its roster or adults. Assert exit 2 and the applicable fixed diagnostic, with no path, marker, or stack frame in either stream. |
| 18 | Copy the TEST fixture under the temp root. Assert exit 2 and the fixed inside-repository diagnostic, with no path or marker, both with and without `--untracked`. Also exercise an outside symlink to the inside copy to verify canonical containment. |
| 19 | Keep the four existing behavior cases and assert subprocess output never includes the `SKIP: needs real files` runner marker. |

During implementation, run `(cd dev/app && node test/check-docs-for-names.test.js)` or `sh dev/tools/run-tests.sh check-docs` from the repository root. Use the same closest test after each change and at review. Master §6 assigns the negative proof to review: drop the untracked listing (AC 10), admit ignored paths (AC 13), and expose the read error (AC 17), restoring the change after each check.

## Decisions and owner work

- Bring changes to flag semantics, scan scope, or existing default output beyond the summary back to Opus and the owner. §3.3 leaves Git/index failure handling beyond the specified intent-to-add case open. If a Git failure or unmerged index needs a new exit policy, or coverage through automatic symlinks needs to change, get that decision before treating such a scan as clean.
- D4 puts the owner-run checkpoint records in `docs/handoff.md` and the release prep note, with counts and no names or data paths. D6 assigns the local pre-push hook edit and real-data checks to burnclouds. Under Q1, the data lives outside the repository and burnclouds pushes from the machine with the local copy. The question of blocking or warning on another machine stays with burnclouds, with blocking as the master plan's default.

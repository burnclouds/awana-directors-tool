# N89 playtest demo and icons implementation plan

Use `playtest` at `2946cf0` as the line-number baseline. The owner approved tracking the seven existing playtest assets in the N89 commit (D-A) and running the presence check on live and playtest (D-B). Land the ignore rules, tests, and seven files together on `public` after the owner confirms 1.51.21b has shipped.

## Edits

| File and current lines | Change |
| --- | --- |
| `.gitignore:17–26` | After line 26, add the five playtest exceptions from master plan §3 for the app manifest, app `icon-*.png`, demo manifest, and `*TEST*.json` and `*TEST*.csv` inside the playtest app’s `try/` directory. |
| `dev/app/test/gitignore.test.js:12–23, 24–32` | Add the seven approved paths to the fresh-clone list and the five synthetic blocked paths listed below to the ignored list. Add `deploy/playtest/app/try` to the TEST filename check and update its description. |
| `dev/app/test/deploy-contents.test.js:13–36, 39–64` | Add `missing(app)` beside `problems(app)`. Check the app and demo manifests, app-manifest icon sources, manifest and apple-touch-icon links in `index.html`, the stamped `SHELL` entries in `sw.js`, and each non-empty `data`, `export`, and `import` demo-manifest value under `try/`. Read files locally and check that targets are files. If a manifest is absent, report its path and continue checking other references. Parse the stamped array as data so the existing unstamped-worker fixture still reports its original error. Combine results with `problems()` for both channels, preserving channel-qualified `missing <path>` messages, the absent-playtest skip, and folder diagnostics. |
| `dev/app/test/deploy-contents.test.js:66–120, 122–167` | Reuse the temporary-copy and subprocess helpers. At lines 135–151, give the two skip variants and the missing-playtest-app case a complete live-only fixture by copying the live app into the temp root. Keep the empty-root case at 130–133. Replace the passing no-demo case at 153–158 with a failing case on a complete copy with `try/` removed. Keep the existing privacy and placeholder cases. Add the negative cases below. |
| `BACKLOG.md:7–9, 51–55` | Copy the N89 entry and its continuation and private publication note from lines 88–90 of the main checkout’s `BACKLOG.md`, after the repository names check. Insert it after the N74 block, preserving pending edits. Mark it done after acceptance with the date, applicable version, and checks used. `dev/app/test/backlog-open-items.test.js:1–9` describes the temporary `OPEN` register. N89 closes with its dedicated deploy check in the same change, so the finished diff needs no `OPEN` entry. |
| `README.md:26, 350` | Update the ignore-exception sentence and the deploy-content test listing for the playtest files and both-channel presence check. |
| `deploy/playtest/app/` | Add the seven existing outputs listed in master plan §4. These are the app manifest, two PNGs, demo manifest, one TEST JSON and two TEST CSVs. Preserve their bytes and use the exact seven paths for verification and eventual staging. |

## Negative tests

- Use `git check-ignore --no-index` for the synthetic paths `deploy/playtest/app/try/real.json`, `deploy/playtest/app/try/club.csv`, `deploy/playtest/app/notes.json`, `deploy/playtest/app/photo.png`, and `deploy/playtest/real.csv`. Each must still be ignored. Each of the seven approved paths must be eligible for tracking.
- On separate temporary playtest copies, remove the app manifest, each PNG, the demo manifest, and each of the three files named by the demo manifest. Also remove the entire `try/` directory. Require exit 1 with the exact missing path and `playtest` channel, and a passing live check.
- Point an app-manifest icon source, each of the two HTML links, and a service-worker `SHELL` entry at a distinct missing file in separate cases. Assert the channel and missing path. Remove the demo manifest from a temporary live copy as a D-B regression case and require `live: missing try/manifest.json` with a passing playtest check.
- Preserve the existing failures for non-TEST data, missing `fake: true`, email outside invented domains, and phones outside 555-01xx, plus the existing skips for absent playtest in both modes.

## Verification and decisions

1. Recheck master plan §2 with local refs and §4 with byte comparisons against the tracked app assets, TEST fixtures, and live copies as applicable. Print only file-level results and the privacy scan counts. Confirm the demo manifest names exactly the three approved fixtures. Stop and bring back any missing original, byte or count mismatch, or extra newly visible output before staging.
2. Run the new validator against a `git archive HEAD -- deploy` export in a temporary directory using `DEPLOY_CONTENTS_ROOT` set to the exported `deploy/`. Require exit 1 with `playtest: missing manifest.json` and a passing live check. After the ignore edit, confirm the scoped untracked list contains exactly the seven approved files and that the N89 diff adds no changes to existing generated files. The worktree already has unrelated generated edits.
3. Run the closest tests from the repository root. Use the first two during edits and the two builder tests as targeted regression checks before review. In Bash, set `set -o pipefail` and tee each run to its own temporary log so the exit status is preserved.

   ```sh
   node dev/app/test/gitignore.test.js
   node dev/app/test/deploy-contents.test.js
   node dev/app/test/make-deploy.test.js
   node dev/app/test/make-deploy-channel.test.js
   ```

4. Check the would-be committed tree in scratch space. Export HEAD, overlay only the N89 ignore rules, tests, and exact seven assets, and use a Git index and object store created inside scratch space to build and re-export the tree. Initialize Git in the re-export for `gitignore.test.js`, then run both closest tests there. Confirm the exported playtest assets are `icon.svg` plus the seven additions. Leave the worktree index and unrelated edits alone.
5. Bring D-C back to the owner if stricter handling of extra TEST files is wanted. Preserve the current allowance while D-C is open. The scratch rebuild and full sweep require owner approval. The owner also controls the commit and release timing. The names check uses the owner's local data and is run by the owner before any push.

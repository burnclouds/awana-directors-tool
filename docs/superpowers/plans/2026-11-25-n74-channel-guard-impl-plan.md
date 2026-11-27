# N74 channel guard implementation plan

Line ranges refer to the current `playtest` worktree. Implement the builder and its callers first. Add the CI content rule after N73 is committed.

## Builder

| `make-deploy.sh` lines | Change |
| --- | --- |
| 2–11 | Document and parse exactly `live` or `playtest` as the first positional argument, optionally followed by `--scratch <dir>` or `--allow-detached`. The argument is the only channel input. After `cd`, clear inherited `GIT_DIR` and `GIT_WORK_TREE`. Match the Git toplevel to `pwd -P` and classify HEAD with `git symbolic-ref`. A plain copy, including a copy nested under another repository, accepts the explicit channel alone and prints a `NOTE:`. `public` and `main` allow `live` in `deploy/`. `playtest` allows `playtest` in `deploy/playtest/`. Other branches require scratch. A detached HEAD requires `--allow-detached` with either explicit channel and uses that channel’s regular target without an ancestry check. Flag and branch refusals exit 1 with the master plan’s `STOP:` fragments and `deploy/ was not touched`. Finish these checks before lines 17–19. |
| 5–11, 47–58, 70–81, 103–126 | For scratch, resolve the physical destination even when the leaf is missing. Reject paths inside or overlapping the repository or protected deployment tree, including via aliases. Inspect existing scratch paths before any write. In a disposable probe, `rsync -a --delete` replaced a nested destination symlink but followed a symlink at the destination root with a trailing slash. Include the task marker, `app` itself, and later direct writes such as `index.html`, `app/try/`, and `app/sw.js` in the escape check. Validate the branch against `[A-Za-z0-9._/-]+` and require a short HEAD SHA. Use the resolved scratch target for all comparisons and writes. Line 72’s `$OLDPWD/$target` concatenation must handle an absolute scratch path. Line 52 must ignore the generated `app-build-kind` and `app-detached` tags alongside `app-source` so a repeat build can pass the existing release checks. |
| 5–11, 70–81, 124–127 | Require a task name for scratch builds. Mark a new scratch folder with that name before writing build output. Store the marker at the scratch root outside the synced app tree. Exempt only that exact marker from the scratch build’s final non-code scan. Reuse is allowed only for continued work on the same task, with an exact match to the existing task marker. Refuse a folder marked for a different task or an existing folder without a valid marker before any write, and report that the build requires a new scratch folder. |
| 59–61 | D5 builder rule. Refuse `playtest.js` and `build-channel.js` in the staged live app before the first output write, including scratch and detached live builds. Match filenames, including in nested app paths, and report the offending name. |
| 82–101, 121–123, 124–127 | Keep source stamping in `stamp-source.sh`. For a nested plain copy, keep the outer repository out of the Git lookups used for source stamping. Insert `app-build-kind` (`feature:<branch>@<short SHA>`) or `app-detached` (full 40-character HEAD SHA) beside `app-source` after stamping. Use `awana-feature-shell-` and `awana-feature-playtest-shell-` for scratch. The latter avoids matching the normal playtest worker’s cache deletion prefix (`dev/app/sw.js:8–9,19`). Print the scratch `NOTE:` last. Keep `docs/handoff.md` as the N74 record for now. Handoff organization is outside N74 and belongs in a separate proposal. After the final scan and output listing succeed, append one UTC-dated `detached build: channel=<channel> sha=<full SHA>` line under `Detached builds`, creating the heading and file if needed. A detached build counts as successful only after the line is written. If the file or heading cannot be created or the line cannot be appended, report the handoff write failure and exit 1 without reporting release success. The target may already have been written. Candidate staging and rollback remain with N80. |

For detached builds, list the output before appending the handoff line. Report the target as refreshed only after the append succeeds.

## Tests and callers

- `dev/app/test/make-deploy.test.js:1–42,44–100,102–104`. Update the header, make `run(tmp, ...args)` forward arguments, and pass `live` explicitly in existing cases and the template build. Use a clean Git environment for ordinary tests and override it only for the inherited-environment case. Add disposable Git copies with an invented identity, a local branch or detached HEAD, sibling scratch folders, and a synthetic `docs/handoff.md`. Seed both deployed channels so the tree comparisons detect cross-channel changes. Add the cases below before cleanup.

| Case | Expected result |
| --- | --- |
| Missing, empty, unknown, or wrong-case channel, extra arguments, bad flags, both flags, missing scratch directory argument, or override flag alone | Exit 1 with the usage `STOP:` and an identical `deploy/` fingerprint. A first-build copy still has no `deploy/`. An override without a channel adds no handoff line. |
| Unknown branch without scratch, branch/channel mismatch, or flag used in the wrong checkout state | Exit 1 with the corresponding `STOP:` and identical `deploy/` for both feature channel requests, `live` on `playtest`, `playtest` on `public` or `main`, and invalid flag/state combinations. |
| Feature branch with scratch, for both channels | Success with a task marker, the branch/SHA tag, feature cache prefix and final `NOTE:`. A repeat build for the same task succeeds. A different task targeting that folder exits 1 with a diagnostic requiring a new folder. Verify the original scratch tree and marker stay byte-identical, then build the different task in a new folder and verify its marker. Also cover an existing unmarked folder. Both deployed trees stay byte-identical. Refuse scratch at, below or above `deploy/`, elsewhere inside the repository, through an alias into `deploy/`, or with an existing output symlink into `deploy/`. Cover a missing destination leaf, sibling path boundaries and an unborn feature branch. |
| Detached HEAD without override, for both channels | Exit 1 with `STOP: HEAD is detached`, identical `deploy/` and unchanged handoff. |
| Detached HEAD with override, for both channels | Success in the requested target with the exact full SHA, exactly one new matching handoff line, and byte-identical output for the other channel. For detached `playtest`, compare the entire live tree outside `deploy/playtest/`. For detached `live`, the live target is expected to gain the SHA tag and the playtest tree stays byte-identical. A planted non-code candidate exits 1 with both deployed trees and the handoff unchanged. |
| Detached HEAD with override and a handoff append failure | In a disposable copy, replace the handoff file with a directory so the line cannot be appended. Verify the requested output reached the final scan and listing, then assert exit 1, a diagnostic identifying the handoff write failure, and no release-success message or handoff record. The other channel stays byte-identical. |
| Allowed named branches and plain copies | `playtest` on `playtest` and in a plain copy updates only its own target, with live output unchanged. Verify `live` on `public` and `main`. Check the plain-copy `NOTE:`, nested-copy behavior, and inherited Git variables pointing elsewhere. Compare live files to a pre-N74 no-argument build of identical inputs in a separate plain temp copy, obtained from the pre-change Git revision for the one-time compatibility check. Normalize only the commit-dependent `app-source` line for Git builds and assert ordinary builds carry neither new tag. |
| D5 builder guard | Plant each banned filename separately in the live candidate. Assert exit 1, the filename diagnostic and identical `deploy/`. Confirm playtest builds retain both files. |

- `dev/app/test/service-worker-browser.test.js:9–10`. Pass `live` in the temporary-copy invocation.
- `dev/app/test/deploy-contents.test.js:13–20,46–55,70–101,122–129`. After N73 is committed, recheck these line ranges, then apply the same filename rule only to the live scan. Use the temporary-copy helper for two independent live failures, one per filename, with playtest clean. Plant both under playtest and verify both channel checks pass. Keep the existing committed-tree check names.
- Once the builder tests pass, update the invocation guidance in `AGENTS.md:19` and `README.md:22,235,389–391`. Preserve the existing README edit. The implementation checkpoint records N74 in `BACKLOG.md` and `docs/handoff.md`.

## Closest checks

Run from the repository root. Every build runs in a disposable copy. Compare the real `deploy/` fingerprint and the existing README, N73 test, and handoff diffs before and after verification.

```sh
sh -n make-deploy.sh
node dev/app/test/make-deploy.test.js
node dev/app/test/make-deploy-channel.test.js
node dev/app/test/deploy-stamp.test.js
sh dev/tools/run-tests.sh --node-only make-deploy
```

After N73 is committed and the CI rule is added, run `AWANA_STRICT_DEPLOY=1 node dev/app/test/deploy-contents.test.js`. Review the browser caller change by diff. The browser run and full suite wait for the owner’s confirmed pre-commit sweep.

## Bring back for a decision

- Raise any unresolved scratch escape, including hard-linked output or an external directory shared with another checkout, before enabling the affected case.
- Bring any ordinary live byte difference to the design reviewer. Bring back any change to the agreed markers, refusal status, need to regenerate deployment output, or builder-test runtime above roughly three minutes. The ignored playtest assets are a separate owner decision.

# Master plan: N89 (track the playtest demo folder, manifest and icons)

Stage 1 (Opus), 2026-11-26. Input for stages 2 to 4. Written on branch `playtest` at `2946cf0`. Untracked; contains no real names, club details, real data paths or URLs. Run the names check on it before it is ever committed (N75).

**Source of the item.** The N89 entry is in the main checkout's `BACKLOG.md` (P2, "Restore the playtest demo folder, manifest and icons in the published site", `<!-- publish: private -->`). It is **not** in this worktree's `BACKLOG.md` (the worktree copy has uncommitted edits and no N89 line). Stage 2 adds the entry here, word for word from the main checkout, before closing it.

**Hard limits for every stage.** No real data is opened, copied or named. The only demo data that may be tracked are the invented TEST fixtures that already come from `dev/test-data/`. No commit, no push, no `make-deploy.sh` run and no rewrite of any file under `deploy/` in stages 2 to 4 unless **[burnclouds]** says so. Nothing in this plan changes the live channel (`deploy/app`, the live branch of `make-deploy.sh`, the live allowlist); 1.51.21b is still being built and N89 reaches `public` only after it ships.

---

## 1. Goal and non-goals

**Goal.** The playtest tree that GitHub Pages publishes (`deploy/playtest/app`) carries the same non-code files the live tree already carries: `manifest.json`, `icon-192.png`, `icon-512.png` and the `try/` demo (its `manifest.json` plus the TEST JSON and the two TEST CSVs). A test turns red if any of them is missing from a committed tree, or if anything the published page or service worker references is absent.

**Non-goals.**
- No change to which files the build picks for the demo, or to how it writes them (section 5).
- No change to `deploy/app`, the live build path or the live allowlist.
- No change to `pages.yml` (N78), the runner (N79), channel selection (N74) or build-then-replace (N80).
- No widening of the e-mail and phone rules to app code (that is N73's D3, still open).
- No new demo data. The fixtures stay exactly as they are.

---

## 2. Decision (a): how the gap is confirmed without a browser

The backlog line says "confirm on the live playtest URL first". The repository already answers it: what Pages publishes is the `deploy/` folder of the commit on `origin/main` (`pages.yml`, `upload-pages-artifact` with `path: deploy`, after a plain `actions/checkout`). A checkout holds tracked files only, so `git ls-tree origin/main` is exactly the published file list. A live HTTP check is an optional extra, not the proof.

Run from the repository root (stage 2 reruns these and pastes the output into the implementation notes):

```sh
# 1. Which rule ignores each file (expect .gitignore:6 for *.csv, :7 for *.json, :11 for *.png)
git check-ignore -v --no-index \
  deploy/playtest/app/manifest.json \
  deploy/playtest/app/icon-192.png deploy/playtest/app/icon-512.png \
  deploy/playtest/app/try/manifest.json \
  "deploy/playtest/app/try/awana-2026-27-TEST-20261029-214815.json" \
  "deploy/playtest/app/try/20261028 -- demo-club-2026-27 TEST.csv" \
  "deploy/playtest/app/try/20261103 -- demo-club-2026-27 TEST.csv"

# 2. What is tracked on this branch and on the published commit (expect only .js .html .css and icon.svg)
git ls-files deploy/playtest | grep -v '\.\(js\|html\|css\)$'
git ls-tree -r --name-only origin/main -- deploy/playtest | grep -v '\.\(js\|html\|css\)$'

# 3. The same check for live, for contrast (expect manifest.json, both PNGs, icon.svg and the four try/ files)
git ls-tree -r --name-only origin/main -- deploy/app | grep -v '\.\(js\|html\|css\)$'

# 4. What the published playtest page and service worker reference
git show origin/main:deploy/playtest/app/index.html | grep -n 'rel="manifest"\|apple-touch-icon'
git show origin/main:deploy/playtest/app/sw.js | grep -o '"manifest.json"\|"icon-[0-9]*\.png"'
```

**Result on 2026-11-26 (read-only, this worktree, `origin/main` ref not fetched):**
- Command 1: all seven paths are ignored, by `.gitignore:7` (`*.json`), `:6` (`*.csv`) and `:11` (`*.png`). The exceptions on lines 22-26 name only `deploy/app/...`.
- Command 2: on `playtest` and on `origin/main` the only non-code file under `deploy/playtest` is `deploy/playtest/app/icon.svg`.
- Command 3: live has all eight non-code files.
- Command 4: the published playtest `index.html` links `manifest.json` (line 10) and `icon-192.png` as the apple-touch-icon (line 13). The published playtest `sw.js` lists `manifest.json`, `icon-192.png` and `icon-512.png` in its `SHELL`. `dev/app/app.js:1995` fetches `try/manifest.json` when "Try it out" is pressed.

**What this means on the published playtest (inferred, not observed live):**
1. "Try it out" fails: `try/manifest.json` is a 404, so the app shows its "this copy of the app has no demo files" alert.
2. The web app manifest and the apple-touch-icon are 404s (no install icon).
3. **More serious than the backlog line says:** `dev/app/sw.js:14` installs the release with `cache.addAll(SHELL)`, and `addAll` rejects if any one file fails. Three `SHELL` entries are 404s, so the playtest service worker can never install. Playtest therefore has no offline copy, and whatever the Update-now flow does with a waiting worker cannot happen there. This is the main reason to do N89 now and not later.

**Optional live check (any machine, no browser), [burnclouds] or an agent with the Pages base URL from the repository settings:** `curl -s -o /dev/null -w '%{http_code}\n' <pages-base>/playtest/app/try/manifest.json` and the same for `manifest.json` and `icon-192.png` under `<pages-base>/playtest/app/`. Expected today: `404` for each; the same three under `<pages-base>/app/` return `200`. The URL is not written into any tracked file.

Also confirmed locally: the ignored copies in this worktree (built 2026-11-25) are byte-identical to the tracked live copies (`cmp` against `deploy/app/...` for all seven), and `deploy/playtest/app/manifest.json` is byte-identical to `dev/app/manifest.json`.

---

## 3. Decision (b): `.gitignore` exceptions, not a new tracked location

**Decision: add five narrow exceptions to `.gitignore`, mirroring lines 22-26 for the playtest tree.** Insert them directly after line 26, inside the same "Files a fresh clone needs" block:

```gitignore
!deploy/playtest/app/manifest.json
!deploy/playtest/app/icon-*.png
!deploy/playtest/app/try/manifest.json
!deploy/playtest/app/try/*TEST*.json
!deploy/playtest/app/try/*TEST*.csv
```

Reasons:
- **The files already live where the app asks for them.** `index.html` links `manifest.json` and `icon-192.png` by relative path, `app.js` fetches `try/...` relative to the page, and `sw.js` lists them by relative path. Moving them would mean changing app code or the build output paths, and both are shared with live (the `live_source` strip applies only to PLAYTEST blocks). That would alter the live channel. Rejected.
- **A shared folder outside both trees** (for example one `deploy/try/` used by both channels) needs `../` fetches in the app, a service worker scope change and a build change. Rejected for the same reason.
- **Generating the files in CI** (running `make-deploy.sh` in `pages.yml`) is a bigger change, needs `terser` and the deploy config in CI, and is N78's territory. Rejected.
- **A wildcard such as `!deploy/*/app/try/*TEST*.json`** would cover any future channel folder without review. The block's own comment says "Narrow on purpose". Rejected in favour of explicit lines; a future channel gets its own lines and its own test entries.
- **The exceptions only un-ignore names that are already safe by construction.** A non-TEST file in `deploy/playtest/app/try/` stays ignored (so a broad `git add` cannot pick it up), any other JSON, CSV or PNG under `deploy/playtest` stays ignored, and a TEST file that is tracked is still checked by `deploy-contents.test.js` (`fake: true`, invented domains, 555-01xx) in CI before Pages publishes.

The `.gitignore` on `playtest` is identical to the one on `public` today (`git diff public -- .gitignore` is empty), so the same five lines merge cleanly at release.

---

## 4. Decision (c): exactly which files become tracked

Seven files, all under `deploy/playtest/app/`. After the exceptions, `git status --short --untracked-files=all deploy/playtest` must list these and nothing else:

| Path under `deploy/playtest/app/` | Origin | Rule it must meet |
|---|---|---|
| `manifest.json` | copy of `dev/app/manifest.json` (rsync in `make-deploy.sh:122`) | web app manifest, no personal data |
| `icon-192.png` | copy of `dev/app/icon-192.png` | image, app icon |
| `icon-512.png` | copy of `dev/app/icon-512.png` | image, app icon |
| `try/manifest.json` | written by `make-deploy.sh:236` | names only the three files below |
| `try/awana-2026-27-TEST-20261029-214815.json` | copy of the tracked `dev/test-data` fixture of the same name | TEST in the name, `fake: true` |
| `try/20261028 -- demo-club-2026-27 TEST.csv` | copy of the tracked `dev/test-data` fixture | TEST in the name |
| `try/20261103 -- demo-club-2026-27 TEST.csv` | copy of the tracked `dev/test-data` fixture | TEST in the name |

**Verification done for this plan (2026-11-26), using the same regexes as `deploy-contents.test.js` lines 10-11, counts only, no content printed:**

| File | `fake` | e-mails | domains seen | phone-shaped | outside 555-01xx |
|---|---|---|---|---|---|
| TEST JSON | `true` | 346 | `example.com`, `example.org` | 43 | 0 |
| 20261028 TEST CSV | n/a | 346 | `example.com`, `example.org` | 43 | 0 |
| 20261103 TEST CSV | n/a | 373 | `example.com`, `example.org` | 46 | 0 |
| `try/manifest.json` | n/a | 0 | none | 0 | 0 |

`try/manifest.json` is `{"data": <the TEST JSON>, "export": <the 20261028 TEST CSV>, "import": <the 20261103 TEST CSV>}`. All four `try/` files are byte-identical to the already-public `deploy/app/try/` copies, and the three data files are byte-identical to the tracked fixtures in `dev/test-data/`. Tracking them publishes nothing that is not already public on `origin/main`.

Stage 2 reruns the `cmp` and the counts before staging and stops if any number changes or any file differs from its `dev/test-data` or `deploy/app` counterpart.

---

## 5. Decision (d): the build

**No change to `make-deploy.sh`.** On a fresh clone the playtest build already produces all seven files from tracked sources: `dev/app/manifest.json` and the PNG icons are tracked (`.gitignore:18-19`), the rsync on line 122 copies them, and lines 226-237 copy the newest TEST JSON and the sorted TEST CSVs from `dev/test-data` (tracked, `.gitignore:20-21`) and write `try/manifest.json`. The gap is only that the output was never committed.

**What must not change:**
- The demo selection, lines 171-178 (every `dev/test-data` data file must be TEST; the newest JSON must be `fake: true`) and 226-237 (newest JSON, first CSV as export, last as import, `printf` manifest). This code is shared by both channels.
- The live branch of the script (lines 118-120, 150-153, 199-215), the live target `deploy/`, and anything that ends up in `deploy/app`.
- The service worker template and the `try/` exclusion in `sw.js:46` and `make-deploy.sh:240` (the demo is fetched fresh, never cached).
- The playtest suffix (`-playtest.3`): no app code changes, so no version bump and no rebuild are needed. Tracking the files changes nothing in the built output.
- The final scans on lines 256-258 (they already allow exactly these names).

**Optional hardening, not in scope unless [burnclouds] asks:** make a playtest build stop if `try/manifest.json` was not written. That line is shared with live, so it is left out of N89.

---

## 6. Decision (e): acceptance criteria

1. `git check-ignore -q --no-index <path>` exits 1 (not ignored) for each of the seven paths in section 4.
2. `git check-ignore -q --no-index` exits 0 (ignored) for `deploy/playtest/app/try/real.json`, `deploy/playtest/app/try/club.csv`, `deploy/playtest/app/notes.json`, `deploy/playtest/app/photo.png` and `deploy/playtest/real.csv`.
3. `git status --short --untracked-files=all deploy/playtest` after the `.gitignore` edit lists exactly the seven files of section 4 as new, and nothing else under `deploy/`.
4. `git diff --stat` for the change touches only `.gitignore`, `dev/app/test/gitignore.test.js`, `dev/app/test/deploy-contents.test.js`, `BACKLOG.md`, `README.md` (test list line), and, if [burnclouds] approves D-A, adds the seven files. No file under `deploy/app` and no byte of an existing tracked file under `deploy/playtest` changes.
5. `node dev/app/test/deploy-contents.test.js` exits 0 on the committed-shape playtest tree (section 7, step 4) and has a passing test named for the playtest demo and icons.
6. The same test fails (exit 1, a message naming the playtest channel and the missing path) when any one of `manifest.json`, `icon-192.png`, `icon-512.png`, `try/manifest.json` or a file named in `try/manifest.json` is removed from a temporary copy of the playtest tree.
7. It also fails when the playtest `sw.js` `SHELL` lists a file that is not in the tree, or the playtest `index.html` links a manifest or icon that is not in the tree.
8. The existing rules still hold on the playtest tree: a planted non-TEST file, a TEST JSON without `fake: true`, an e-mail outside the invented domains or a phone number outside 555-01xx in `try/` makes the test fail (today's planted cases, unchanged).
9. An absent `deploy/playtest` folder is still a skip, not a failure (today's behaviour, unchanged).
10. A committed-shape export of the tree (section 7, step 4) builds no differently: running `make-deploy.sh playtest --scratch` on it **[burnclouds approves the run]** produces the seven files byte-identical to the tracked ones.
11. `node dev/app/test/gitignore.test.js` exits 0 and its "files a fresh clone needs" list includes the seven playtest paths.

---

## 7. Decision (f): test plan

**Test changes (stage 2).**

`dev/app/test/gitignore.test.js`:
- Add to the not-ignored list (lines 18-21): the seven playtest paths of section 4.
- Add to the ignored list (lines 13-14): `deploy/playtest/app/try/real.json`, `deploy/playtest/app/try/club.csv`, `deploy/playtest/app/notes.json`, `deploy/playtest/app/photo.png`, `deploy/playtest/real.csv` (criterion 2). `check-ignore --no-index` works for paths that do not exist, so these need no files.
- Add `deploy/playtest/app/try` to the folders in the "every data file ... is marked TEST" test (line 25).

`dev/app/test/deploy-contents.test.js`:
- Add a function `missing(app)` next to `problems(app)` that returns the paths the tree must hold and does not: `manifest.json`; every `src` in `manifest.json`'s `icons`; the `href` of `rel="manifest"` and `rel="apple-touch-icon"` in `index.html`; every entry of the `SHELL` array in `sw.js` (parsed from the stamped line `const SHELL = [...]`); `try/manifest.json`; and every non-empty `data`, `export`, `import` value in `try/manifest.json`, resolved under `try/`. Pure file reads; no git, no network.
- Call it from `checkDeploy()` on the playtest tree and report missing paths as `playtest: missing <path>` inside the existing playtest result, so criterion 5 is the existing "the committed deploy/playtest folder is clean" test. Whether live is checked the same way is decision D-B.
- Change the existing test "a playtest app without try/ passes" (line 153) to "a playtest app without its demo fails", since that shape is exactly the N89 bug. The synthetic empty-app fixtures in lines 130-151 create an empty live `app/`; if D-B puts `missing()` on live too, those fixtures must copy the real live tree instead (`withTempDeploy(..., true)`), or the "absent playtest is skipped" tests would go red for the wrong reason.
- Add planted cases for the playtest channel only, each on a temporary copy: delete `manifest.json`; delete `icon-192.png`; delete `try/manifest.json`; delete the file `try/manifest.json` names as `import`; append a nonexistent name to `SHELL` in `sw.js`. Each must fail with `missing`.
- Keep every planted case for the existing rules as it is (criterion 8).

**Commands (closest test files; targeted only, no full sweep without asking burnclouds):**

```sh
node dev/app/test/gitignore.test.js
node dev/app/test/deploy-contents.test.js
node dev/app/test/make-deploy.test.js          # unchanged script; confirms nothing regressed in the build tests
node dev/app/test/make-deploy-channel.test.js  # channel selection unchanged
```

**Committed-shape check without committing (CI shape, read-only to the real index):**

```sh
scratch=$(mktemp -d)                # use the session scratch folder, never inside deploy/ or a checkout
idx=$(mktemp); cp "$(git rev-parse --git-path index)" "$idx"
GIT_INDEX_FILE=$idx git add .gitignore dev/app/test deploy/playtest/app
tree=$(GIT_INDEX_FILE=$idx git write-tree)
git archive "$tree" | tar -x -C "$scratch"
(cd "$scratch" && node dev/app/test/gitignore.test.js && node dev/app/test/deploy-contents.test.js)
git archive "$tree" -- deploy/playtest/app | tar -t | grep -v '\.\(js\|html\|css\)$'   # expect icon.svg plus the seven files
rm -f "$idx"
```

(`git write-tree` adds unreferenced objects to the object store and changes no branch, index or working file. `gitignore.test.js` calls `git check-ignore`, so in the extracted copy run it with `git init -q` first or run it from the worktree; `deploy-contents.test.js` needs no git.)

**Before the change, as a red baseline:** run the new `deploy-contents` test against a `git archive HEAD` export of today's `playtest` commit. It must fail with `playtest: missing manifest.json` (and the others). This shows the test catches the real gap and not only planted ones.

**Full sweep:** only before the commit, and only after asking burnclouds (standing rule).

---

## 8. Decision (g): edge cases

- **Fresh clone (today, before N89).** `deploy/playtest/app` has no manifest, no PNG icons and no `try/`. The new test fails on it. That is correct and is the baseline in section 7.
- **Fresh clone (after N89).** The seven files arrive with the clone. `deploy-contents` and `gitignore` tests pass with no build. A playtest rebuild on that clone rewrites the same bytes, so `git status` stays clean (criterion 10).
- **CI shallow checkout (`actions/checkout@v4`, depth 1).** A shallow checkout has every tracked file of the commit, so the seven files are present. Neither new check reads history: `missing()` reads files, and `check-ignore` reads `.gitignore` only. Nothing new depends on `git log`, tags or `origin/*`.
- **The order of landing.** The test, the `.gitignore` lines and the seven files must arrive on `public` in the same commit (or the files before the test). If the test reached `public` without the files, CI would go red and block every Pages deploy, live included. Stage 2 keeps them in one change; nobody cherry-picks the test alone.
- **`try/` holds `manifest.json` and a non-fake TEST JSON.** The new exception would let git track it, but `problems()` fails it (`try/ json is not marked fake`) locally and in CI before Pages publishes. The build also refuses it earlier (`make-deploy.sh:176-178`).
- **`try/` holds a file without TEST in its name.** It stays ignored (the exceptions require `TEST`), so `git add -A` cannot stage it. If present locally, `problems()` fails the local run (`not a TEST file in try/`). Only `git add -f` would track it; CI would then fail.
- **`try/manifest.json` names a file that is not there, or a file that is not TEST.** `missing()` reports the absent name; a present non-TEST name is already a `problems()` failure.
- **`try/` holds an extra TEST file not named by the manifest** (for example an older fixture left behind). Allowed by today's rules and not published by the app. Not made a failure in N89; see D-C.
- **A TEST CSV with a real-looking e-mail or phone.** Caught by the existing `try/` rules (CSV has no `fake` flag; the TEST name plus the domain and 555-01xx rules are its guard).
- **Playtest absent** (a checkout with no `deploy/playtest`): still a skip (criterion 9).
- **Live tree.** Unchanged. If D-B is "no", `missing()` is not run on live; if "yes", live already holds all files and passes.
- **The names check (N75).** Seven new tracked files fall under N75's scan of tracked files. They hold only invented names, but **[burnclouds]** runs `check-docs-for-names.js` before the push as always.

---

## 9. Stage plan

- **Stage 2 (implementer).** Add the N89 entry to this worktree's `BACKLOG.md` (copied from the main checkout) and an `OPEN` check only if the backlog rules call for one. Rerun section 2 and section 4 checks. Write the failing tests first (red baseline), then the five `.gitignore` lines, then confirm green with the committed-shape check. Update the README test-list line for `deploy-contents.test.js` and the `.gitignore` exceptions sentence. Do not stage or commit; leave the seven files untracked-but-not-ignored for [burnclouds] (D-A).
- **Stage 3 (review).** Check the diff against criteria 1-11, confirm no `deploy/app` byte changed, confirm the plan's counts still hold.
- **Stage 4 ([burnclouds]).** Approve the full sweep, commit on `playtest` (`.gitignore`, tests, docs, the seven files), and merge to `public` with the next release **after** 1.51.21b is live. Run the names check before the push. After Pages deploys, the optional `curl` check of section 2 should return `200` for the three playtest paths, and a phone visit to playtest should install the service worker.

---

## 10. Decisions for burnclouds

- **[burnclouds] D-A. Track the already-built files now, or wait for the next playtest build.** The seven files already sit in `deploy/playtest/app` from the 2026-11-25 build and are byte-identical to the public live copies. Default: track them as they are in the N89 commit (no rebuild, no `deploy/` rewrite). The alternative is to add them when the next playtest build is committed; then the test and the `.gitignore` lines must wait for that same commit (section 8, order of landing).
- **[burnclouds] D-B. Run the new presence check on live too?** Default: yes, as a guard only. Live already passes, the built output does not change, and it would catch the same class of bug on live. It costs a rewrite of three synthetic test fixtures (section 7). Say no to keep N89 strictly playtest-only.
- **[burnclouds] D-C (small).** Treat a TEST file in `try/` that `try/manifest.json` does not name as a failure? Default: no (allowed today, harmless, not fetched).

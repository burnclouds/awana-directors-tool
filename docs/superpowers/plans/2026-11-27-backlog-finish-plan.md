# Backlog finish plan

Stage 1 (Opus), 2026-11-27, **revision 1 the same day with the owner's decisions** (section (d), "Decided"). Read-only survey of both checkouts; this file is the only change. Untracked: run the names check on it (`--untracked`) before it is ever staged. It contains no real names, club details, personal data or machine paths. "The owner" is the repository owner; "main checkout" is the `public` branch checkout; "the worktree" is the `n-backlog-integration` worktree on `playtest`.

Model roles follow `AGENTS.md` and the backlog workflow: Codex Astra plans, Codex Sol builds, Claude Sonnet verifies, Claude Haiku writes docs-only changes, Claude Opus reviews privacy, data-safety and release items. Nothing below is committed or pushed without the owner's word; the names check runs against the real data before any push; the full suite runs only before a commit and only after the owner confirms; browser tests run in the owner's terminal.

**The owner's decisions of 2026-11-27 (binding for this plan):**

1. Everything goes into `public` and into **1.51.22**, including N3, N70, N71 and N72. The release ships all open work that is built and verified. Section (a) says what each item still needs to count as verified.
2. **N3 has one source of truth:** the backlog entry is the record; N3 is built; it ships in 1.51.22. The final code is on `playtest`. The paused history moves to the archive (section (c), T3).
3. The private data stays out of the repository, and the **names check against the real data is an owner step before every push**, with the data path set outside the repository.

## 0. What the survey found

1. **Two different BACKLOG.md files.** The main checkout's `BACKLOG.md` is uncommitted (restructured 2026-11-25) and lists N3, N68, N70–N90 with Stage lines; it still says N3 is paused and N70 deferred. The worktree's `BACKLOG.md` (committed at `eeb9bc7`, plus the uncommitted N91 entry) is the older layout: it has N91, N3, N68, N70, N71, N72, N74 and N86 as entries and **no entries for N73, N75–N85, N87–N90**. N85 and N87 exist in the worktree only as plans and handoff sections. N74 and N86 are still `[ ]` although both are committed.
2. **The 8 uncommitted `deploy/playtest/` files in the worktree are byte-identical to `public`** (the 1.51.21b-playtest.3 output already committed on `public` as `ff445aa`). They contain none of N73–N87. They are stale build output: never commit them by hand; the next build overwrites them.
3. **Where N3 lives.** N3 was built on the `n3-calendar-builder` branch (its own worktree), integrated through the `n-backlog-integration` branch, and both were merged into `playtest` (rounds 2–7 at `4edcca2`). Checked today: `n3-calendar-builder`, `n-backlog-integration`, `n70-location-codes`, `n71-planning-center` and `n72-review` each have **0 commits not in `playtest`**, and their worktrees have no uncommitted changes. A further, generated copy of N3 is the playtest build output under `deploy/playtest/` on `public` (`e910b50`, then `ff445aa`). The remote `playtest` branch is 4 commits behind local `playtest`. The record that says "paused" is the main checkout's backlog; the 2026-11-24 N3 release brief in the worktree says it ships.
4. **Playtest-only gating.** The live build (`make-deploy.sh live`) strips every `// BEGIN PLAYTEST … // END PLAYTEST` block and `/* PLAYTEST: … */` comment. The worktree's `dev/app/` has 44 such markers in 12 files (`app.js` 14, `app-season.js` 5, `season.js` 4, `app-drive.js` 4, `drive.js` 3, `reports.js` 3, `reports-season.js` 3, `app-update.js` 2, `app-tools.js` 2, `calendar-safety.js` 2, `app-merge.js` 1, `calendar.js` 1). Some guard the playtest save channel (they must stay playtest-only); others gate features that now ship (they must be promoted to plain code). Merging alone would ship N3 *without* its gated parts.
5. **`public` has commits `playtest` lacks:** `76a1c6f` (Pages deploy retry, never cancel a running deploy), `ff445aa` (playtest.3 build), `e6b698b` (N77 comment fix). The worktree's `.github/workflows/pages.yml` is older (no retries, `cancel-in-progress: true`). Keep `public`'s workflow in every merge.
6. **N75's tool and tests are on `playtest` only** (`eeb9bc7`). The local pre-push hook allows `public -> main` and `playtest -> playtest`, runs the node tests in a detached worktree, and does not yet run the names check (D6 pending).
7. **CHANGELOG** on `playtest` has a `1.51.22 (unreleased)` section with only N86 in it.
8. The main checkout has five untracked plans and an untracked `docs/retired/BACKLOG-done-2026-11-25.md`, not ignored; a broad `git add` picks them up.

## (a) Status table

"Ready for 1.51.22" means: its acceptance tests pass (Node, and browser in the owner's terminal), Sonnet has verified the diff against its plan, Opus has signed off where the item touches privacy, data safety or release, and its backlog entry is ticked with date, version and test.

### Uncommitted changes

| Change | Where | State | Needed to close |
|---|---|---|---|
| N87 substitute packet (`app.js`, `app-season.js`, `app-todo.js`, `reports.js`, `reports-season.js`, `index.html`, `style.css`, two new tests) | worktree | Built; Node `cover-packet` 11/11 after the progress-rule fix; browser test has 3 open failures under diagnosis | Astra diagnoses, Sol fixes; owner runs `cover-packet-browser` and the plan's browser regressions; Sonnet verifies; Opus privacy review (emergency and medical excluded by default, nothing persisted); owner asks for the commit |
| N87 plans (master, impl) | worktree, untracked | Written | Names check `--untracked`, then commit with N87 |
| [Frozen N87 substitute packet](../../retired/handoff-full-2026-11-27.md#n87-substitute-packet-2026-11-26) and [sign-off rule](../../retired/handoff-full-2026-11-27.md#n87-sign-off-rule-2026-11-27) | worktree | Written | Commit with N87 |
| BACKLOG N91 entry | worktree | Written | Commit with the backlog reconciliation (T1) |
| 8 `deploy/playtest/` files | worktree | Stale copy of `ff445aa` | Discard at T2; the release build regenerates `deploy/` |
| Restructured `BACKLOG.md` | main checkout | Uncommitted | Folded into the single reconciled copy (T1), which lands on `public` with the release |
| 5 untracked plans + `BACKLOG-done-2026-11-25.md` | main checkout | Untracked | Names check `--untracked`; commit with the release (D13) |

### Committed on `playtest`, needed for 1.51.22

| Item | Commit | Still needed to be ready |
|---|---|---|
| N73 playtest validator | `9f454b7` | Node tests in the release run; tick |
| N74 channel guard | `9f454b7` | Node tests; tick (worktree entry still open) |
| N77 build-date check (playtest part) | `9f454b7` | Tick with the public part `e6b698b` |
| N79 failure beats skip | `2946cf0` | Tick |
| N86 save receipt | `48eed0f` | Owner's `save-receipt` and Drive browser runs; Opus stage-4 review (data safety); tick |
| N75 names-check tool | `eeb9bc7` | Owner runs `check-docs` tests; owner applies the D6 hook edit; first real-data run; tick |
| N76 release paperwork | `eeb9bc7` | Sonnet re-checks the State block against the deploy record at release time |
| N80 candidate build | `eeb9bc7` | Owner's N80 browser run; tick |
| N85 open my class | `eeb9bc7` | Owner's confirming `tonight-class-browser` run (16/16 after fixes); tick |
| N89 playtest demo files | `eeb9bc7` | Confirm demo and icons on the published playtest URL after the release; tick |
| N77 Pages comment (public part) | `e6b698b` on `public` | Tick with the playtest part |
| **N3 calendar maker** | rounds 2–7 `4edcca2` and earlier N3 commits, all on `playtest` | Backlog reconciliation T3 (one record, paused history archived); promote its PLAYTEST-gated blocks to live code (T4); owner's browser runs of `calendar-maker-browser`, `calendar-correction-browser`, `drive-inplace-browser`, `drive-autosave-browser`; an authenticated Drive write on the invented TEST file (the handoff lists it unverified); `docs/DATA-FORMAT.md` and the How it works text for every new calendar field with its upgrade path; Opus release and data-safety review of merge and Drive paths; CHANGELOG entry |
| **N70 location codes** | `4f0d169`, `aa8856c`, merged at `5aee6a7` | Backlog entry rewritten from "deferred" to built; Sonnet verifies against the entry (general codes carry no names or roster identifiers; restoring filters never changes saved settings or records; unavailable filters are reported); browser run; Opus privacy review of the code contents; CHANGELOG |
| **N71 Planning Center** | inert foundation `a533392`, `efcc770` and the pilot commits | Ships as built: **disabled**. Sonnet verifies the live build makes no Planning Center request, stores no token, and shows no control unless enabled; Opus privacy review of what is present but off. Phase 1 (API fields and authorization, needs the owner's developer access) and the independent privacy review are still required before it is turned on, and stay open after 1.51.22 |
| **N72 attendance review** | Phase A `e41978c`; Check-Ins comparison `c6938f9`, `de8db6a` | Phase A: Sonnet verifies the three acceptance cases (make-up night, carried-forward sign-off, class change), the current-season limit and read-only behavior; browser run; Opus privacy review. Phase B code ships disabled behind N71 with the same "no request, no token" check; turning it on waits for N71 phase 1 |
| N68 pace thresholds | evidence and rollover fixture `b741bf5` | The fixture and evidence ship if their tests pass; the review itself needs the owner's sign-off history (real data stays outside the repository) and stays open |

### Open and not yet built

| Item | Pri | Needs | Close condition |
|---|---|---|---|
| N78 Pages permissions and deploy record (public) | P2 | Opus master plan (release), Astra, Sol, Sonnet; lands before the 1.51.22 push | Permissions scoped to the deploy job; URL and record from the attempt that succeeded; record written after upload; workflow test |
| N81 named demo fixtures | P3 | After 1.51.22 (D8) | Manifest with named roles; one selection function; test |
| N82 generated docs | P3 | After 1.51.22 (D9) | Docs test fails when a script or test is added without regenerating |
| N83 content-hash cache identity | P3, W | Deferred (D7) | — |
| N84 report controller | P3 | In 1.51.22 (D5) | Report and print tests unchanged |
| N88 attendance follow-up | P3 | Not now (D6) | — |
| N90 handoff directory | P3 | Approved for 1.51.22 | Directory plus index and D8 workflow wording |
| N91 volunteer list | P3 | Owner scope (D12), Opus privacy review | Review accepted before design |

## (b) Dependencies and order

```
T3 N3 one record + T1 backlog reconciliation ─┐
N87 browser fixes ─> owner test sitting ──────┤
T4 PLAYTEST-block inventory and promotion ────┼─> T2 merge public into playtest ─> release candidate on playtest
N71/N72 "disabled in live" check ─────────────┘                                        │
N78 on public ──────────────────────────────────────────────────────────────────────────┤
D3 names check ready (hook, data path outside repo) ───────────────────────────────────┴─> merge playtest into public ─> 1.51.22
N79 + N80 verified ─> N83 (deferred)
N89 verified ─> N81 (both touch demo selection in make-deploy.sh)
N85 + N87 committed (met at 889d31c) ─> N84 (both touch app.js) ─> N82
N71 phase 1 ─> N71 enabled; N72 Phase B enabled;  N72 Phase A in use ─> N88
```

Order: T3 and T1 (records), N87 finish, T4 (gating inventory), N84, owner test sitting, T2, release candidate, N78, 1.51.22, then the post-release items.

## (c) Release path

One release, **1.51.22**, containing everything in the "needed for 1.51.22" table. A playtest-channel build of the same code is the release candidate the owner tries first. Generated `deploy/` output is produced only by `sh make-deploy.sh <channel>` on the matching branch and committed as the build's output; nobody edits or hand-copies it.

### T3. N3: one source of truth (Sonnet, before any other release step)

- **Final code:** the `playtest` branch, worked in the `n-backlog-integration` worktree. No N3 work happens anywhere else from now on.
- **Reconciliation step:** (1) for `n3-calendar-builder` and the `n-backlog-integration` branch, confirm `git merge-base --is-ancestor <branch> playtest` and an empty `git status` in their worktrees (both true today; re-check on the day); (2) list every N3 plan and brief (`2026-11-18-calendar-maker-plan.md`, the 2026-11-23 calendar safety plan, the 2026-11-24 round briefs) and link them from the N3 entry; (3) rewrite the N3 entry in the reconciled backlog as **built, on `playtest`, ships in 1.51.22**, with the Stage line "4 verify" and the remaining checks from section (a); (4) move the pause note (2026-11-18) and the 2026-11-24 ship decision, as history, to `docs/retired/BACKLOG-done-<date>.md` under N3, so the open list holds no "paused" text.
- **Retiring the other copies (owner approves; local only, no push):** remove the `n3-calendar-builder` worktree and delete its branch; delete the `n-backlog-integration` branch label (the worktree folder of that name stays, on `playtest`); the generated N3 copy under `public`'s `deploy/playtest/` is replaced by the release build; the main checkout's "paused" entry disappears when the reconciled backlog lands on `public`. The same retirement applies to the merged `n70-location-codes`, `n71-planning-center` and `n72-review` worktrees and branches. The remote `playtest` branch is updated only by an owner-authorized push.
- **Guard against recurrence:** the N3 entry names `playtest` as the only place N3 changes; any new N3 work is a new ID or a Stage note on that entry.

### T1. One backlog (Sonnet; Haiku for wording)

Reconcile both copies into the main checkout's 2026-11-25 layout, as a working-copy edit on `playtest`: add N85, N87, N91; mark N73, N74, N77, N79, N86 and the `eeb9bc7` items with their commit and what is still needed; N3 per T3; N70, N71 and N72 rewritten as built (N71 and N72 Phase B "built, ships disabled; enabling waits for phase 1"). After the release merge, the `public` copy is the only copy.

### T4. PLAYTEST-block inventory (Astra; Sol promotes; Opus reviews)

Classify each of the 44 markers as **channel safety** (playtest save copy, playtest update channel, playtest-only demo: stays gated) or **feature gate** (N3, N70, N72 and the cancellation and first-night work: promoted to plain code so the live build keeps it). Acceptance: a scratch-mode `make-deploy.sh live` build contains every shipping feature, and the existing playtest-channel tests still prove the live build never writes to a playtest copy.

### Owner's test sitting (one terminal session, after N87's fixes, T4 and N84)

- Node: `sh dev/tools/run-tests.sh check-docs` (N75).
- Browser: N80; N85 `tonight-class-browser`; N86 save receipt and Drive; N87 `cover-packet-browser`; N3 `calendar-maker-browser`, `calendar-correction-browser`, `drive-inplace-browser`, `drive-autosave-browser`; the N70 and N72 browser files.
- One authenticated Drive write on the invented TEST file (N3).
- Failures go to Astra for diagnosis and Sol for the fix, then are re-run singly.

### Release steps

1. **T2 (Sonnet, Astra on conflicts):** merge `public` into `playtest` (brings `76a1c6f`, `ff445aa`, `e6b698b`); `pages.yml` from `public`; discard the 8 stale `deploy/playtest/` files. The owner asks for the merge commit.
2. **Commit A (playtest), on the owner's word:** N87, T1, T3 and T4 changes. Complete the N90 cutover before Commit A. Full suite first, after the owner confirms.
3. **Release candidate:** `sh make-deploy.sh playtest` on `playtest`, committed as build output. On `public`, a "Playtest build" commit that changes only `deploy/playtest/` (the `ff445aa` pattern). Owner runs the names check against the real data, then authorizes the push. The owner tries N3, N70, N72 Phase A and N85–N87 on the invented TEST club at the playtest URL; this is also the N89 check.
4. **N78 on `public`** (Opus plan, Astra, Sol, Sonnet), so the 1.51.22 push produces a correct deploy record.
5. **Merge `playtest` into `public`** (Sonnet; Opus release review of the diff): no ignored files, no demo files outside the allowlist, `dev/app/drive-config.js` empty, no inbox content, `pages.yml` is `public`'s plus N78.
6. **Paperwork (Haiku; Sonnet verifies):** CHANGELOG 1.51.22 with N3, N70, N72 Phase A, N85, N86 and N87 as user-visible entries (N71 and N72 Phase B are present but off; release tooling is private and stays out of the public text); `docs/DATA-FORMAT.md` for N3's calendar fields; closed entries moved to `docs/retired/BACKLOG-done-<date>.md`; a release prep note `docs/superpowers/plans/<date>-release-1-51-22-prep.md`.
7. **Owner runs, in order:** the full suite (after confirming); `AWANA_STRICT_DEPLOY=1 sh dev/tools/run-tests.sh --node-only`; then **the names check against the real data**: `node dev/tools/check-docs-for-names.js --untracked <real-data.json>`, with the data file kept outside every repository folder (the tool refuses a copy inside). Every hit is resolved before going on.
8. **Commit C (public), on the owner's word:** code, docs and `sh make-deploy.sh live` output in one commit; `deploy/` is regenerated by the build, never by hand.
9. **Push, owner authorizes:** the pre-push hook (D3 applied) re-runs the node tests and the names check on the exact commit, reading the data path from the environment variable that points outside the repository.
10. **Deploy record:** after the Pages run, Sonnet records in the release prep note and `docs/handoff/release-1.51.22-<date>.md`: commit, version, build, which deploy attempt succeeded (N78), node-test result, and names-check scope counts (counts only, no names, no path). Then the State block in `BACKLOG.md` matches it (N76), and the version history artifact is republished (D14).

## (d) Decisions

### Decided by the owner, 2026-11-27

- **Release scope:** everything built and verified goes into `public` and 1.51.22, including N3, N70, N71 and N72 (N71 and N72 Phase B as built, disabled until N71 phase 1 and its privacy review).
- **N3 record:** the backlog entry is the single record; built; on `playtest`; ships in 1.51.22; paused history archived (T3).
- **Real data:** stays outside the repository; the names check against it is an owner step before every push.

### Still open, with recommended defaults (one sitting)

The first one gates every push.

| # | Decision | Recommended default |
|---|---|---|
| **D3** | **Names-check readiness (N75 D6)** | Owner runs the N75 tests, applies the hook edit (blocking; fail closed when the data variable is unset; `--no-verify` is the explicit bypass), sets the data variable to the local copy outside every repository folder, and confirms a dry-run push is refused when the variable is empty. Another machine without the copy is blocked, not warned. |
| **DR** | **Retiring the merged branches and worktrees (T3)** | Yes, after T3's ancestry checks; local only. |
| **DT** | **T4 classification** | Owner approves Astra's list of which PLAYTEST blocks stay channel-only. |
| D4 | N90 handoff directory | Yes: `docs/handoff/<ID>-<date>.md` plus an index; cut over before Commit A for 1.51.22. |
| D5 | N84 report controller | In 1.51.22 (approved 2026-11-27). |
| D6 | N88 attendance follow-up | Not now; revisit after N72 Phase A has been used for a quarter. |
| D7 | N83 content-hash cache | Defer. |
| D8 | N81 named demo fixtures | After 1.51.22. |
| D9 | N82 generated docs | After N84, as runner commands plus a short map. |
| D10 | N71 phase 1 access | Owner checks for Planning Center developer access and who authorizes it. |
| D12 | N91 scope | Directors only; screen and print; contact details off paper by default; Opus privacy review first. |
| D13 | Untracked main-checkout plans | Commit with the release after the names check. |
| D14 | Version history artifact | Keep republishing after each deploy. |

## (e) Work that needs no owner input, in order

1. **Sonnet:** T3 checks and the N3 entry rewrite; T1 reconciliation (working copy only).
2. **Astra, then Sol:** N87's three browser failures.
3. **Astra:** T4 inventory; then a scratch live build showing what each shipping feature looks like in live output. Sol promotes after the owner's DT answer.
4. **Sonnet:** verify N70, N72 Phase A and the "disabled in live" property of N71 and N72 Phase B against their entries.
5. **Opus:** privacy reviews of N87, N70, N72 and the disabled N71 code; release and data-safety review of N3's merge and Drive paths.
6. **Opus, then Astra:** N78 plan against `public`'s `pages.yml`. Sol builds only on the owner's word (public-branch change).
7. **Haiku:** CHANGELOG 1.51.22 draft, `DATA-FORMAT.md` additions for N3, release prep note skeleton.
8. **Sol:** Complete the approved N90 cutover before Commit A.
9. **Sol:** N84 before release verification.
10. **After 1.51.22, as approved:** N81, N82.

## (f) Stopping rule

Finished for this round when:

- 1.51.22 is live from `public`, its deploy record names the successful attempt, and the owner's names check against the real data ran clean on the pushed commit;
- the playtest channel serves the matching build with its demo and icons;
- N3, N70, N72 Phase A, N73–N80, N85–N87 and N89 are ticked with date, version and test and moved to the archive; N3 has one entry and no other copy;
- N71 and N72 Phase B are in the release, verified off, with their open phase recorded;
- N78 is closed; there is one `BACKLOG.md`, on `public`.

Deliberately left open: N71 phase 1 and enabling (Planning Center access and an independent privacy review), N72 Phase B enabling (after N71 phase 1), the N68 review (owner's sign-off history), N81 and N82 (after 1.51.22), N83 (deferred), N91 (scope decision and privacy review). Each stays `[ ]` with a Stage line naming what restarts it.

## (g) Risks

1. **Real names in a public push (highest).** The names check has not run before the last several pushes, and 1.51.22 is the largest merge to `public` so far. Mitigation: D3 before any push; the owner runs it with `--untracked` before Commit C; the hook re-checks the exact pushed commit; the real data never sits inside a repository folder. A mistake on `public` is effectively permanent (the old public commit precedent).
2. **Planning Center code on the public branch.** N71 and N72 Phase B ship disabled. The risks are a reachable control, a stored token, or a request made in live. Mitigation: the "no request, no token, no control" verification and Opus review; enabling stays gated.
3. **Features stripped by the live build, or playtest behavior leaking live.** The 44 PLAYTEST markers decide this. T4 and the scratch live build gate it; the playtest-save tests must still pass.
4. **N3 drifting again.** Mitigated by T3: one entry, one branch, merged copies retired, history archived.
5. **Data format.** N3 adds calendar fields; older app copies opening newer files must degrade as documented, and `DATA-FORMAT.md` must ship with the release.
6. **Older workflow overwriting the newer one.** Merge `public` into `playtest` first and keep `public`'s `pages.yml`.
7. **Stale or hand-edited deploy output.** Only the builder writes `deploy/`; the 8 stale files are discarded.
8. **Child data on paper and in codes (N87, N70, N91).** Default exclusions, Opus privacy reviews, no names in location codes.
9. **Test gaps.** Several items were committed "without further testing at the owner's direction"; the owner's test sitting must happen before Commit C.
10. **Parallel handoff edits.** Keep one active writer per checkout until the cutover. The cutover resolved this risk by giving each task its own checkpoint file.

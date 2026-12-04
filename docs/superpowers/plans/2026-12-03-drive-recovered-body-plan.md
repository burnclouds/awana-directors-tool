# Keep the Drive file associated with a recovered save

**Confirmed by source inspection** on `playtest` at `805ac87`. The issue tracked in item 5 of `docs/superpowers/plans/2026-12-03-n106-n109-correction-plan.md:37–45` occurs when Drive confirms a different body and the app opens it synchronously. The screen shows the confirmed file, but the save records the original local text as its merge base and leaves the Drive record attached to the previous season object.

## Execution order

1. `dev/app/app-season.js:409–415,432–437` synchronizes the data, reads `s0 = seq`, serializes the season as `text`, and passes `s0` as the Drive save option `seq`. `dev/app/app.js:87` forwards those options. In `dev/app/app-drive.js:186–192`, `seq0` takes that option, falling back to the current `App.editSeq()` when omitted. Each call to `editedSince()` compares the **current** `App.editSeq()` with the fixed `seq0` using strict inequality. The getter returns `seq` (`app-season.js:316`).
2. `app-drive.js:189–190,261–269` starts `body` at `text` and can replace it with a merge during upload. The adapter can return a previously confirmed body that differs from the current source text (`dev/app/drive.js:380–388`). After the upload, `app-drive.js:274–284` checks the season identity, updates the revision and name, optionally awaits revision pinning, then checks the identity again. Line 285 tests whether `up.savedBody` is defined and differs from `body`. The `up.recovered` flag alone only affects the status text here.
3. With a differing body and no intervening edit, line 286 reads the sequence, gets equality, and calls `App.openSeason`. For valid dates, `app-season.js:369–374` bypasses the discard prompt and calls `openParsed` immediately. Line 389 calls `setSeason` first. Line 35 increments `seq`, replaces `App.season`, and clears the prior dirty state. Lines 36–45 load and rebase the data. Back at line 389, `openParsed` sets `App.seasonSource` to the opened season and text. All of this precedes the return to Drive.
4. `app-drive.js:287` reads the counter again. Even with no user edit, the increment at line 35 makes `editedSince()` true, short-circuiting the source-text check. Lines 290–293 store a snapshot of parsed `text` in `c.base`, set `c.remerge = true`, and return. The intended lines 288–289 would bind `c.season` and `c.year` to the opened season, snapshot parsed `up.savedBody`, and clear `c.remerge`.

The stale season reference matters on the next save. `app-drive.js:176–183` requires the current season object and year, or a matching original Drive-open candidate. Without a matching candidate, `driveHandoff.get().cur` is null (lines 391–393), and the next save takes the new-file path (lines 329–346).

| Other outcome | Refresh and resulting Drive state |
|---|---|
| Differing confirmed body, real edit during upload | Line 286 skips the open. Lines 290–293 keep the edited season in memory, use the original `text` snapshot as the base, and set `remerge` true. Line 262 uses that flag to merge on the next in-place save even at the same Drive revision. |
| Missing or equal `savedBody`, no merge | Line 295 skips refresh, snapshots `body`, and clears `remerge`, including when a local edit arrived after serialization. |
| Missing or equal `savedBody`, merge completed | Lines 300–305 check the sequence once before opening. On a synchronous matching open they bind the new season and year, snapshot merged `body`, and clear `remerge`. With an intervening edit, lines 306–309 skip the open, snapshot `text`, and set `remerge` true. |

## Change for Sol

Edit only the two guards at `dev/app/app-drive.js:286–287` (two replacement lines). On the first line, capture whether the sequence still matches **before** refresh and the open completes synchronously in one short-circuit Boolean: evaluate `!editedSince()` first, then require the existing refresh call to return exactly `true`. On the second line, use that stored Boolean together with the existing source-text equality check. The strict return check handles the date-repair Promise at `app-season.js:375–386`, including when an earlier open left matching source text. A completed open uses the confirmed bytes as the base, so any edit logged while applying the file remains a local difference (`app-season.js:35–40`).

### Callers checked

Paths below are relative to `dev/app/`. The counter is documented at `app-season.js:10` as counting both edits and file opens. Keeping the fix inside the differing-body branch preserves that contract for every caller.

| Call | Source locations and purpose |
|---|---|
| Direct `setSeason` calls | `app-season.js:48` applies a file merge, `:388–390` opens parsed season data and forwards refresh options, `:816–822` starts a new season, and `:1657–1675` restores a history version. |
| Production `openSeason` with refresh | `app-drive.js:285–286` opens the server-confirmed body and `:300–305` opens an ordinary merged body. |
| Other production `openSeason` calls | `app.js:1777,1780` opens selected files, `app-update.js:89` opens a carried season, and `app-season.js:371` retries an ordinary open after discard approval. |
| Explicit refresh calls in tests | Under `test/`: `calendar-maker-browser.test.js:52`, `cover-packet-browser.test.js:44`, `calendar-correction-browser.test.js:28,70,124,240,281,309`, and `tonight-class-browser.test.js:28`. |

## Coverage and regression test

- **The path is covered; the wrong Drive state is missed.** `dev/app/test/undo-autosave-browser.test.js:15–24,71–95`, “an identical confirmed Drive refresh keeps both stacks and an ordinary open clears them”, returns `body` plus a newline. This reaches line 286. It checks season replacement, attendance, Undo and Redo. Both Drive branches run after the open, so those assertions pass either way.
- `dev/app/test/drive-autosave-browser.test.js:240–275,354–358` tests ordinary merged refresh (F), real concurrent edits (A, B, H), and a pending remerge across handoff (J). These exercise the ordinary merge branch. `dev/app/test/drive.test.js:313–326,375–389` (B1, B2, B8) checks adapter recovery below the app. `dev/app/test/drive-calendar-review.test.js:65–93,120–147` exercises Drive races and recovery messages with a constant edit sequence and a no-op open in the save harness. None checks the Drive record after a differing confirmed body replaces the season.

**Proposed Node test** in `dev/app/test/drive-calendar-review.test.js`, beside the VM save tests at lines 120–128. Use the existing VM setup pattern at lines 65–93 to exercise the production `App.driveSave.go` with real season serialization and a fake Drive client. Seed one in-place file through `driveHandoff.set` with no picker candidate. Have the client confirm a different valid body with a distinct club title and a new revision. Give the synchronous `openSeason` stub the production contract: verify the refresh option, increment a mutable edit sequence, install a newly parsed season and its source text, and return true.

1. With no late edit, assert one refresh, the confirmed title, and a non-null `driveHandoff.get().cur` carrying the original file ID, confirmed revision, and `remerge === false`. Before the fix the title is correct but `cur` is null. To verify the private merge base, edit the confirmed title locally and save again against a newer remote revision that changes a separate field and retains the confirmed title. The uploaded merge must contain both edits. With the original title as base the two title changes would clash and the automatic merge would keep the Drive title (`app-drive.js:227–243`).
2. In a fresh case, make a real local change and advance the sequence after the fake upload starts and before it returns the same differing response. Assert zero opens, the local change intact, and the same file ID with the confirmed revision and `remerge === true`. This guards against forcing every recovery down the clean branch.

From the repository root, run `node --test dev/app/test/drive-calendar-review.test.js` before and after the fix. **UNCONFIRMED by execution**: the proposed test's red and green results. This review used source inspection only.

## Decisions for the owner

- No product decision is needed for this correction. The existing branches already specify when to adopt the confirmed body and when a real edit requires another merge.

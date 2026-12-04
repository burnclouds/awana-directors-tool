# Master plan: N86 (save receipt and saved-copy check)

Stage 1 (Opus, data safety), 2026-11-26. Input for stages 2 to 4 (Astra implementation plan, Sol build, Sonnet verify with Opus review at stage 4). Written on branch `playtest` at `2946cf0` from a read-only look at the code. This file is untracked. It holds no real names, club details, real data paths or URLs. Run the names check on it before it is ever committed (N75).

**Where the item comes from.** The N86 entry is in the main checkout's `BACKLOG.md` (P1, "Save receipt and saved-copy check", publication note "Save receipt and saved-copy check | After saving, show where the file went and let the leader confirm a downloaded copy opens with the right club year and changes."). It is **not** in this worktree's `BACKLOG.md`, which has uncommitted edits and no N86 line. Stage 2 adds the entry here word for word, with its Stage line, before work starts, and adds N86 to `OPEN` in `dev/app/test/backlog-open-items.test.js` only if a Node-only check can be written for it (section 8 says one can).

**Hard limits for every stage.**
- No real data file is opened, copied or named. Tests use only the invented TEST fixtures in `dev/test-data/` or text built in the test from `Season.blank('2026-27')`.
- **What a leader's saved file contains does not change.** `Season.toJson` and every save path's body stay byte-for-byte the same. The receipt and the check live only in page memory.
- The check reads the chosen file only in memory. It writes nothing to localStorage, sessionStorage, IndexedDB, Cache Storage, the data file, the Debug tab's opened-file list (`App.opened`) or the console, and makes no network call.
- The playtest sibling-copy rule holds: in the playtest channel a save writes only `<name>-playtest.json` (`playtest.js:6`, `:20-22`, `:48`), never the original. Nothing in N86 adds a write path, and the check never gets a writable handle.
- No commit, no push, no `make-deploy.sh` run, no rewrite of `deploy/`.

---

## 1. Goal and non-goals

**Goal.** After a save the leader pressed, a compact receipt says, in plain words: where the file went (type, not path), the time, how many edits are still unsaved, and only what the app can actually establish about the outcome. Where the app cannot know the outcome (a browser download), the receipt offers **Check saved copy**. The leader picks the file, and the app compares its club year and change count with the save, in memory.

**Non-goals.**
- No change to file contents, file names, save styles, Drive merging, pinning, or the playtest adapter's write rules.
- No change to when edits count as saved (`markSaved`). The one exception is a reporting fix: the app must be able to tell "written to the chosen file" apart from "fell back to a download". Today both return `true` (section 2.2).
- No receipt for automatic saves (decision D2).
- No "open this copy" from the check. The check never loads the picked file into the app.

---

## 2. Current save behaviour, per destination (decision (a))

All saves of the data file start at `App.saveNow` (`dev/app/app-season.js:338-371`). The Save button calls it through the TEST two-press gate (`:372`). `saveNow` settles a held draft first (`:342`, `resolveDraft` at `:74-83`), then runs the Planning Center warning (`App.guardedSave`, `dev/app/app.js:305-308`), then `go()` (`:348-369`). `go()` takes `s0 = seq` (`:350`) and, once the save counts as sent, calls `markSaved(s0)` (`:241-253`). `markSaved` keeps only the edits made after `s0` as unsaved, and sets `savedAt`. The status line (`status()`, `:213-235`) then shows "saved hh:mm", or "N unsaved edits" plus the ● count badge (`#btnUnsavedEdits` and `#unsavedCount`, `dev/app/index.html:26`). The comment at `:168` already says it: "Saved" can only mean the download started.

`saveNow` picks the route at `:345-347`:
- `driveOn`: Drive is set up and on, and this is not `opts.local`.
- `oneOff`: a "Download now" from the Save menu while Drive is on (`app-drive.js:398`, `:412-413`).
- `single`: not Drive, not oneOff, and `config.saveStyleLocal` is not `'dated'`. The file is saved over one chosen file.

### 2.1 Browser download

- `App.download` in `dev/app/app.js:70-96`. `local()` (`:74-78`) builds a Blob URL, clicks an `<a download>`, and returns nothing.
- Reached when: the style is dated (`app-season.js:358-361` with `{ local: true }`); oneOff (same lines); `single` on a browser without `showSaveFilePicker` (Firefox, Safari, phones) or with TEST data loaded (`app.js:93-95`); and the fallback inside `saveOver` (`:154`).
- Return: `undefined`. `saveNow` treats anything but `false` or `'copy'` as sent (`app-season.js:362-363`, `:366-368`), so `markSaved` runs as soon as the click is made.

### 2.2 In-place file handle (Chrome and Edge, "One file")

- `saveOver` in `dev/app/app.js:148-156`. The first save opens `showSaveFilePicker` (`:150`), and later saves reuse `App.localHandle`. `App.localHandle` is reset when a data file is opened (`:1935`). The writable is closed at `:151`, which returns `true`.
- Cancelled Save as box: `AbortError` returns `false` (`:153`). `saveNow` returns `false` with no `markSaved` (`app-season.js:367`), so the edits stay unsaved. This is the "picker cancel" case. The status line is not redrawn on that path today, which is harmless because nothing changed.
- Any other error: `App.localHandle = null; fallback(); return true` (`:154`). **A failed write falls back to a download and still returns `true`.** The caller cannot tell a confirmed write from an unconfirmed download. N86 must fix that return (section 4.1).

### 2.3 Google Drive (`dev/app/app-drive.js`, `dev/app/drive.js`)

- `App.download` hands JSON to `App.driveSave.go` (`app.js:80-92`). `go` (`app-drive.js:327-345`) queues `goRun` (`:287-310`).
- In place: `lineage()` (`:173-181`) names the exact Drive file. `saveInPlace` (`:183-283`) uses `D.updateMerged` (`:239-247`), which runs a merge if someone else saved (`:214-238`). On success it sets `st.last = 'saved hh:mm'` and flashes the button green (`:258`). Drive returns `headRevisionId`. The body saved may be a merge, different from the text that was sent (`:259-280`).
- New dated file: `D.save` (`drive.js:131-138`, a multipart POST) into the club folder (`app-drive.js:297`). Success sets `st.last` and the green flash (`:304`).
- **Drive refusal:** a 403 or 404 (`DriveError` kind `'folder'`, `drive.js:17`) on a pressed save asks for the folder again (`app-drive.js:298-303`). If the leader cancels the picker, the error propagates. `App.download` then downloads a local copy once (`app.js:87`) and shows "Google Drive will not let this app save to that folder…" with Try again or Close (`app.js:88-89`, wording from `explain`, `app-drive.js:312-322`). Close resolves `'copy'`, and `saveNow` resolves `false` and does not call `markSaved` (`app-season.js:362`). The edits stay unsaved, and a copy has been downloaded. Calendar review and a file switch return `false` with no copy (`app.js:86`).
- An automatic save never asks. A refusal becomes a quiet "waiting for a folder" on `#driveStatus` (`app-drive.js:300`, `:23`, `:37`), covered by `drive-autosave-browser.test.js` 3.5 (`:237-244`).

### 2.4 Playtest sibling copy (`dev/app/playtest/playtest.js`, playtest blocks of `app.js` and `app-season.js`)

- `saveNow`'s playtest branch (`app-season.js:351-356`) always calls `App.download('awana-<year>.json', …, { auto })`. `App.download` sends every JSON in playtest to `savePlaytest` (`app.js:72`, `:116-145`).
- With no target yet, `showDirectoryPicker` opens (`:126`). A cancel is an `AbortError`, caught silently (`:139`), and returns `false`. The edits stay unsaved.
- Local: `Playtest.saveLocal` (`playtest.js:19-27`) refuses a non-playtest name (`:20`) or the same entry as the original (`:22`), then writes with `createWritable({ mode: 'exclusive' })`. A resolved write is a real write to the sibling.
- Drive: `playtestSave` (`playtest.js:45-65`) finds or creates the sibling in the same parent. It refuses a renamed original (`:35`), a moved or changed copy (`:50`, `:55-58`), and a stale revision. A refusal throws, `savePlaytest` alerts (`app.js:141`) and returns `false`, and the edits stay unsaved.
- The button says "Save playtest copy" or "…to Drive" (`app.js:110-114`), and `#playtestFile` shows the copy's name (`:105`; the element is added by `make-deploy.sh:529`).

### 2.5 Facts the check depends on

- The file format is `'awana-season'` (`season.js:16`). The Debug "Readable copy" is `'awana-season-readable'` (`:484`) and must be told apart from a data file.
- History entries **fold**: an edit to the same area within `MERGE_MINUTES` adds its changes to the last entry (`season.js:1588-1597`). `history.length` alone can stay the same across two saves. The **change count** is therefore defined as the sum of `history[i].changes.length`. It grows with every recorded edit, including Undo and Redo, which are recorded as separate entries.
- `Season.fromJson` can append a "File upgrade" entry while parsing (`season.js:153-155`). The check must **not** use `Season.fromJson`. It parses the raw JSON and counts from the raw `history`.
- Opening files goes through `openFilesNow`, which calls `noteOpened` (Debug list, `app.js:207-210`, `:1892`) and `markTest`. In playtest, clicks on `#fileAny` and `#splashFiles` are turned into folder pickers (`app.js:1974-1976`). The check needs its **own** `<input type="file">` and must not touch any of these.
- Finding, out of scope: with Drive on, "Download now" (oneOff) returns `undefined`, so `saveNow` calls `markSaved` (`app-season.js:361-363`). The Drive edits then show as saved although Drive does not have them. N86 states that honestly on the receipt (section 4.3) but does not change it (D4).

---

## 3. What the app can and cannot establish (decision (b))

| Destination | Can establish | Cannot establish |
|---|---|---|
| Browser download | The download was started at hh:mm, with the club year and change count of the text it handed over. | Whether the browser finished the file, which folder it went to, its final name (browsers add " (1)"), or whether the leader cancelled a "Save as" prompt the browser itself showed. |
| File handle (Save as, then save over) | The browser accepted and closed a write to the file the leader chose, at hh:mm. | The folder path (never exposed) and whether something else changes the file later. |
| Save as cancelled | Nothing was written. Every edit is still unsaved. | (Nothing more to know.) |
| Handle write failed, fell back to download | The write failed, and a download was started instead. | Same as a download. |
| Drive, in place | Drive accepted revision R of the same Drive file at hh:mm. The save may have merged others' changes. | Whether other leaders' browsers have reloaded it. |
| Drive, new dated file | Drive created the file in the club folder at hh:mm. | (Nothing more to know.) |
| Drive refused, copy downloaded | Drive did not save. Every edit is still unsaved. A local copy download was started. | Where the copy landed (as for a download). |
| Playtest, local sibling | The browser wrote `…-playtest.json` in the chosen folder, at hh:mm. The original was not written. | The folder path. |
| Playtest, Drive sibling | Drive accepted the sibling copy in the original's folder. The original was not written. | (Nothing more to know.) |
| Playtest, picker cancelled or refused | Nothing was written. Every edit is still unsaved. | (Nothing more to know.) |

The receipt only offers **Check saved copy** where the outcome is a download (the three "download started" rows). Everywhere else the browser or Drive has already confirmed or refused the write. A check there would read the same bytes the app just wrote and add nothing.

---

## 4. Design

### 4.1 Reporting the outcome without changing the save

A new optional `opts.note` object is passed from `saveNow` to `App.download`, and from there to `driveSave.go` and `goRun`, which fill it in. Return values keep their current truthiness, so no existing caller changes behaviour:

- `local()` sets `note.dest = 'download'`.
- `saveOver` sets `note.dest = 'handle'` on a closed write. It sets `note.dest = 'download', note.fellBack = true` on the fallback, and `note.cancelled = true` on `AbortError`. It still returns `true`, `true` and `false`.
- In the Drive branch, `goRun` sets `note.dest = 'drive-inplace'` with `note.revision`, or `'drive-new'`. The refusal path in `App.download` sets `note.dest = 'drive-copy'` and `note.driveKind = err.kind` before it returns `'copy'`.
- `savePlaytest` sets `note.dest = 'playtest-local'` or `'playtest-drive'`, depending on whether the target has an `id`. It sets `note.cancelled = true` on `AbortError`, and `note.refused = true` otherwise. The alert stays as it is.

`saveNow` builds the receipt from `note`, from the fingerprint of the exact text it sent (section 4.4), from `markSaved`'s result and from the unsaved count. It then calls `App.saveReceipt.show(receipt)`. This happens only for a save the leader pressed (`!auto`), and also on the paths that resolve `false` (cancel, refusal), so a cancel gets a receipt saying nothing was saved.

**Reason:** one object filled in where each outcome is known. That is smaller and safer than a second return protocol, and it leaves `sent === false` and `'copy'` handling exactly as tested today.

### 4.2 Where it shows

- **Placement:** a one- or two-line `role="status"` strip, `#saveReceipt`, inside `#stickyTop` directly under the header (the same band as `#pcColsBar`). It does not cover the tabs, and the phone Save bar (`#saveNudge`) stays at the bottom. **Reason:** it must be seen right after pressing Save at the top, and a toast (`App.flash`, 8 s) is too short to act on.
- **Size:** at most two lines on a 390 px phone, with no sideways scroll. Buttons are at least 44 px high on touch screens, matching the R12 checks in `save-dot-browser.test.js`.
- `App.liveTip.fileInfo` (`app.js:516`) adds the receipt's first line, so the (i) still says it after the strip is closed.

### 4.3 What it shows

One line of facts and up to two buttons. It shows no file name, no folder name and no person's name. Examples:

- Download: "**Download started 14:32** · club year 2026-27 · 0 unsaved · The browser does not say where the file went. [Check saved copy] [×]"
- Handle: "**Saved to the file you chose 14:32** · 2026-27 · 0 unsaved [×]"
- Handle fell back: "**Could not write to the chosen file; a download was started instead 14:32** · … [Check saved copy] [×]"
- Save as cancelled: "**Not saved: Save as was cancelled** · 3 unsaved edits [×]"
- Drive in place: "**Saved to Google Drive 14:32** (one file, updated) · 0 unsaved [×]". If merged: "· others' changes merged".
- Drive new: "**Saved to Google Drive 14:32** (new dated file) · 0 unsaved [×]"
- Drive refused: "**Not saved to Google Drive: Drive refused the folder.** A copy download was started 14:32 · 3 unsaved edits [Check saved copy] [×]". The Try again dialog is unchanged and comes first.
- oneOff with Drive on: "**Download started 14:32** (a copy; Google Drive was not updated) · … [Check saved copy] [×]"
- Playtest local or Drive: "**Playtest copy saved 14:32** (the original file was not changed) · 0 unsaved [×]"
- Playtest cancelled or refused: "**Not saved: playtest copy** (folder not chosen / Drive refused) · 3 unsaved edits [×]"

"Unsaved" is the same number as the ● badge: the length of `unsavedSummary()` after `markSaved`, exposed as `App.unsavedCount()`. Edits made while the save ran stay counted (the existing test at `save-dot-browser.test.js:88-107`).

### 4.4 The fingerprint (a new pure module, `dev/app/save-receipt.js`)

`SaveReceipt.fingerprint(text)` returns `{ ok: true, year, changes }` or `{ ok: false, reason }`. `reason` is one of `'empty'`, `'too-big'`, `'not-json'`, `'readable-copy'`, `'not-a-data-file'` or `'no-history'`. The function strips a BOM and runs `JSON.parse`. It requires `format === 'awana-season'` (and returns `'readable-copy'` for `'awana-season-readable'`). It reads `year` as a string, and sets `changes` to the sum of `changes.length` over `history`. An empty history gives `changes: 0`.

`SaveReceipt.compare(expected, picked)` returns one of `'match'`, `'other-year'`, `'older'` (fewer changes), `'newer'` (more changes) or `'blank-match'` (same year, both 0). The module uses no DOM and no storage, and is loaded by Node tests and the page alike, in the same UMD pattern as `store.js`.

**Reason:** the comparison is pure logic, so it is cheap to test thoroughly in Node. Keeping it out of `Season` guarantees that the save format code is not touched.

The receipt computes `expected` from the **text that was sent** (or, for in-place Drive, from `up.savedBody` when present), not from `App.season` afterwards. Later edits therefore do not move the target.

### 4.5 When the receipt clears

- **Close (×):** hidden. The record is kept for the (i) until one of the events below.
- **Next pressed save:** replaced.
- **Another file opened, a new season, or Merge applied** (`setSeason`, `app-season.js:28`, and `adopt`, `:37`): cleared, record included, so a stale year is never compared.
- **Page reload or close:** gone, because it lives in memory only.
- **Confirmed destinations** (handle, Drive, playtest) fold to the (i) after 60 s. **Download receipts** stay until closed or checked (D2).
- An edit after a save does not clear the receipt. Its unsaved count is redrawn live, and "Check saved copy" still compares against the save, not the current memory.

### 4.6 The Check saved copy flow (decision (d))

1. The button clicks a dedicated hidden `<input type="file" id="fileCheckSaved" accept=".json,application/json">`. It is not `#fileAny`, `#fileMerge`, `#splashFiles` or `#vFiles`, so `openFiles`, `noteOpened`, `markTest`, Validate and the playtest folder intercept are never reached. **Reason:** `<input type=file>` works on every browser and phone the app supports, and it gives a read-only `File`. Unlike `showOpenFilePicker`, it grants no handle and no permission that persists, and it can never become a write path (which keeps the playtest rule safe).
2. On `change`: take `files[0]`, then **immediately** set `input.value = ''`. If there is no file, this was a cancel (point 6).
3. If `file.size` > 25 MB, report "too big to be a data file" without reading it. Otherwise `await file.text()`.
4. `fingerprint(text)`, then drop `text` and `file` (set them to `null`). Only `{ ok, year, changes, reason }` survives.
5. `compare(receipt.expected, picked)`, then replace the strip's second line with the result.
6. Nothing else is read: not the file's name, `lastModified`, `type` or path, and no roster, history labels or values.

**Result wording** (it shows no names; the only data shown are two club years and two counts):
- match: "✓ This copy has club year 2026-27 and the same 412 changes as the save at 14:32. It is the file you saved."
- older: "✗ This copy has 398 changes; the save at 14:32 had 412. It is an older copy. [Download again]"
- newer: "This copy has more changes (430) than the save at 14:32 (412): it was saved later, here or by someone else. It is not the file from 14:32."
- other-year: "✗ This copy is club year 2025-26, not 2026-27."
- blank-match: "This copy is club year 2026-27 with no recorded changes, like the save. The app cannot tell two blank files of the same year apart."

A same-year, same-count copy saved by another leader would also say "match". The wording "has … the same changes" is deliberate: it reports the evidence and claims nothing more. The plan states that limit, and so does the help text.

---

## 5. Failure handling (decision (e))

| Case | What happens | Unsaved state |
|---|---|---|
| Check picker cancelled (no file, or the `cancel` event) | Nothing is shown or changed. The strip stays as it was, and focus returns to the button. | Unchanged. |
| Save as cancelled (`saveOver` AbortError) | A receipt saying "Not saved: Save as was cancelled". No check is offered. | Unchanged: every edit is still unsaved (as `app-season.js:367` does today). The status line is redrawn. |
| Playtest folder picker cancelled | A receipt saying "Not saved". No check. | Unchanged. |
| Unreadable file (`file.text()` throws, not JSON, empty, too big) | "This file could not be read as a data file." No detail from the file is shown. The exception message is not logged. | Unchanged. |
| Readable copy picked | "This is a Readable copy, not a data file. Pick the .json you saved." | Unchanged. |
| Another club year | "✗ club year X, not Y" (section 4.6). | Unchanged. |
| A file with no changes (history empty or missing) | When the save had changes: "This copy has no recorded changes; it is not the save at hh:mm." When the save had none either: blank-match. | Unchanged. |
| Drive refusal (pressed) | The existing Try again or Close dialog first, then the "Not saved to Google Drive" receipt with the check offered for the downloaded copy. A successful Try again replaces it with the Drive receipt. | Unchanged: the edits stay unsaved (`'copy'` resolves `false`). A matching check does **not** mark them saved, because Drive still lacks them. |
| Drive refusal (automatic) | No receipt. The existing quiet "waiting for a folder" line. | Unchanged. |
| Playtest Drive refusal (renamed, moved or changed copy) | The existing alert, then a "Not saved: playtest copy" receipt. No check. | Unchanged. |
| The file switched during the save (`fileSwitched`, `app.js:86`) | No receipt, because the receipt belongs to a file that is no longer open. | Unchanged. |

No check result ever changes the unsaved state (D1).

---

## 6. Privacy (decision (f))

**Held in memory.** The receipt record holds `{ dest, at (Date), year, changes, unsavedAfter, confirmed, merged, fellBack, driveKind }`. A check holds the `File` and its text only within one `async` function, and both are set to `null` right after `fingerprint` returns. The check's result keeps `{ year, changes, verdict }`. There are no names, file names, paths, revision IDs in the visible text, or `lastModified` values.

**Discarded.** The text and `File` are dropped when `fingerprint` returns. The receipt record is dropped on a file open, a new season, Merge or a page unload. The input's `value` is cleared before reading.

**Never.** No localStorage, sessionStorage, IndexedDB or Cache API. No `fetch`, XHR, `sendBeacon` or WebSocket. No `console.*`. No `App.opened.push`. No `App.flash` with file content. No `URL.createObjectURL` of the picked file. No change to `App.season`, `App.seasonSource` or `App.localHandle`.

**The test that proves it** (`save-receipt-browser.test.js`, "the check stores, sends and logs nothing"):
1. Open the TEST fixture. Save (TEST data always downloads). Capture the download to a temporary folder.
2. Before the check, record: `Object.keys(localStorage)`, `Object.keys(sessionStorage)`, `(await indexedDB.databases()).map(d => d.name)`, `await caches.keys()`, `App.opened.length`, and `Season.toJson(App.season)`.
3. Start collecting `page.on('request')`, `page.on('console')` and `page.on('pageerror')`. Wrap `fetch`, `XMLHttpRequest.prototype.open`, `navigator.sendBeacon`, `Storage.prototype.setItem` and `URL.createObjectURL` with counters.
4. `setInputFiles('#fileCheckSaved', downloaded)`, then wait for the verdict.
5. Assert that the storage keys, database names and cache keys are identical; that there are zero requests, zero wrapped calls and zero console messages; that `App.opened.length` and the season JSON are unchanged; that `#fileCheckSaved.value === ''`; that the page text contains neither the picked file's name nor any first or last name from the fixture's roster (read in Node from the fixture); and that `App.saveReceipt._held()` (a test hook that returns whether any `File` or text reference is kept) is `false`.

Repeat steps 3 to 5 with an invented unreadable file and with a Readable copy (built in the test from the fixture through the app's own Readable export), so the error paths are proven too.

---

## 7. Acceptance criteria (decision (g))

1. A pressed save that downloads shows a receipt with "Download started", the time, the club year, the unsaved count and **Check saved copy**, and no file or person name.
2. Picking the file just downloaded reports a match with the same club year and change count.
3. Picking an earlier download of the same year (fewer changes) reports "older copy" and offers Download again. Picking one with more changes reports "newer".
4. Picking a file from another club year reports both years and no match.
5. Picking an empty, non-JSON, too-big or non-season file reports "could not be read as a data file". A Readable copy is named as such.
6. Picking a same-year file with no history reports "no recorded changes" (or blank-match when the save also had none).
7. Cancelling the check picker changes nothing: the same receipt, the same unsaved count, and no message.
8. Cancelling the Save as box writes nothing, leaves every edit unsaved (the ● badge count is unchanged), and shows "Not saved: Save as was cancelled" with no check button.
9. A Save as write that fails and falls back to a download says so, and offers the check.
10. A successful in-place handle save says "Saved to the file you chose" and offers no check.
11. A pressed Drive save that Drive refuses (403) and whose folder picker is cancelled downloads one copy, shows the existing Try again dialog, then a "Not saved to Google Drive" receipt with the check. The edits stay unsaved after a matching check.
12. A successful Drive save (in place or dated) shows "Saved to Google Drive", with no check. An in-place merge says "others' changes merged".
13. An automatic save, successful or refused, shows no receipt (the status line behaviour is unchanged).
14. In the playtest channel, a save shows "Playtest copy saved (the original file was not changed)". Only the `-playtest.json` sibling is written (local and Drive). A cancelled folder picker or a Drive refusal shows "Not saved", and the edits stay unsaved.
15. The receipt clears when another file is opened, a new season is started or a merge is applied. A new pressed save replaces it.
16. Edits made after a save update the receipt's unsaved count, and the check still compares against the save's own year and count.
17. The saved file's bytes are identical with and without N86: there is no new top-level key, and the text equals `Season.toJson` at save time.
18. The check stores nothing, sends nothing and logs nothing (the section 6 test).
19. On a 390 px phone the receipt fits in two lines, with no sideways scroll and buttons at least 44 px.
20. The receipt is announced (`role="status"`), its buttons are keyboard-reachable, and Esc or × closes it.

---

## 8. Test plan (decision (h))

**Node (no browser; `sh dev/tools/run-tests.sh --node-only` or the single file):**
- New `dev/app/test/save-receipt.test.js` for the pure module. Fingerprint of `Season.toJson(Season.blank('2026-27'))` gives 0 changes. After invented edits recorded with `Season.record` (including two folded into one entry within `MERGE_MINUTES`, and an Undo), the count equals the sum of changes. BOM, `'not-json'`, `'readable-copy'` and a non-season format each get their reason. The result has exactly the keys `ok, year, changes` (or `ok, reason`). Each `compare` verdict is covered. The count is read from raw JSON, and an older-version fixture that `fromJson` would upgrade still counts the raw history.
  `node dev/app/test/save-receipt.test.js` or `sh dev/tools/run-tests.sh save-receipt`
- Extend `dev/app/test/playtest-channel.test.js` (vm style, `appContext` at `:86-116`). With `opts.note`, `App.download` in playtest sets `dest: 'playtest-drive'`, and the writes are still only `[['update', 'copy', copyName]]`, with `live.text` unchanged (same as `:186-216`). A stubbed `showDirectoryPicker` that throws `AbortError` gives `note.cancelled` and returns `false`.
  `node dev/app/test/playtest-channel.test.js`
- New vm-style cases for `saveOver` (in `save-receipt.test.js`, or a small `save-outcome.test.js` loading `app.js` like `playtest-channel.test.js` does). A fake `showSaveFilePicker` returns a handle (dest `'handle'`), throws `AbortError` (`false`, `cancelled`), or gives a writable that throws (`true`, `dest: 'download'`, `fellBack`). The saved text is unchanged in all three.
- `dev/app/test/drive-errors.test.js`: no change expected. Rerun it, because `explain` is reused.
- `versions.test.js` and `deploy-contents.test.js`: rerun after adding `save-receipt.js` and its `<script>` tag. Bump the version line of every changed script, because `make-deploy.sh` refuses an unchanged version.
- `backlog-open-items.test.js`: add N86 to `OPEN` with a check that `dev/app/save-receipt.js` exists. It goes red when it is built, and is closed at stage 4.

**Browser (Playwright; these need a normal terminal with `NODE_PATH` set to a node_modules that holds Playwright, and are reported SKIP otherwise):**
- New `dev/app/test/save-receipt-browser.test.js` in the style of `save-dot-browser.test.js` (TEST fixture through `#splashFiles`, `acceptDownloads: true`, two presses for TEST data, `test()` helper, the "N passed, N failed" line). It covers criteria 1 to 8, 15, 16, 17, 18, 19 and 20. For 8 and 10, stub `window.showSaveFilePicker` and clear `App.testFiles` in a test-only context (an `addInitScript` that makes the gate see no TEST file is not acceptable, because it would weaken the guard). Prefer the vm test above for the handle paths, and keep the browser cases to download and cancel.
  `NODE_PATH=<dir with playwright> node dev/app/test/save-receipt-browser.test.js` or `sh dev/tools/run-tests.sh save-receipt`
- Extend `dev/app/test/drive-autosave-browser.test.js` with the fake Drive's `refuseUpload` (`:57`) for criteria 11 to 13: a pressed refusal with the folder picker cancelled (`window.__folder` unset) gives one download, the dialog, the receipt and unsaved state, and a matching check leaves it unsaved. In place and dated give the Drive receipt. Automatic gives no receipt (next to 3.5 at `:237`).
  `NODE_PATH=<dir with playwright> node dev/app/test/drive-autosave-browser.test.js`
- Rerun `save-dot-browser.test.js`, `save-style-browser.test.js`, `drive-inplace-browser.test.js` and `update-autosave-browser.test.js` (`saveNow` is shared). `sh dev/tools/run-tests.sh save` covers the first two.
- The playtest channel in a browser is not covered by an existing browser test. Criterion 14 is proven by the vm tests above plus a hand check (below).

**Hand checks (add to `docs/reference/playtest-checklist.md` section 2 and the section 6 table):**
- Desktop Chrome: Save as and Cancel; then Save, Check saved copy with the real download, and with an older download.
- Firefox: a download receipt.
- Phone: the receipt layout; the check from the phone's Downloads.
- Playtest: save, and see that the original file's modified time is unchanged.

Full sweep only before a commit, and only after burnclouds confirms (AGENTS.md).

---

## 9. Build order and estimate (3 to 5 days, as the backlog says)

1. `save-receipt.js` and its Node test (0.5 day).
2. `opts.note` through `download`, `saveOver`, the Drive branch, `goRun` and `savePlaytest`, with vm tests (1 day).
3. The receipt strip, `App.unsavedCount`, the clearing hooks, the (i) line and help text in `info.js` (1 day).
4. The check input and flow, and the privacy test (0.5 to 1 day).
5. The Drive and playtest browser cases, phone layout, checklist rows, CHANGELOG line and version bumps (0.5 to 1 day).

Files expected to change: `dev/app/save-receipt.js` (new), `app.js`, `app-season.js`, `app-drive.js`, `index.html`, `style.css`, `info.js` and tests. `playtest/playtest.js` should not need a change, because the outcome is set in `app.js`'s `savePlaytest`. `season.js`, `drive.js` and `deploy/` are not changed.

---

## 10. Decisions for burnclouds

- **D1 [burnclouds]: what a failed check does.** Recommended: it only reports, and offers **Download again**. It never puts edits back to unsaved, because `markSaved` has already dropped them and rebuilding them would be a riskier change to save state. The alternative is to treat a download as unsaved until a check matches. That is safer in principle, but it would show "unsaved" after every phone download that the leader never checks, and it changes the R12 Save bar.
- **D2 [burnclouds]: how long the receipt stays.** Recommended: download receipts stay until closed or checked, confirmed ones fold into the (i) after 60 s, and there is no receipt for automatic saves. The alternative is the same timeout for all.
- D3 [burnclouds], minor: confirm that the receipt shows no file name. Recommended: no name, because a leader-chosen name could contain a family name.
- D4 [burnclouds], minor: the "Download now" copy while Drive is on currently marks the Drive edits saved (`app-season.js:361-363`). N86 only says so on the receipt. Should it become a separate backlog item?

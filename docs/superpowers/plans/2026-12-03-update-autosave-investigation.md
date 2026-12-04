# Update and auto-save browser test investigation

All three timeouts point to the test answering a custom dialog twice. The app still renders the IDs, controls, and text the tests expect. The captured run reports 9 passed and 3 failed. Line references below are for HEAD `a65e8ea`, and test line numbers refer to `dev/app/test/update-autosave-browser.test.js`.

## How the regression entered the test

`b11fa46` added the three direct DOM interactions and reported 12/12. On the other branch, `f5bedd3` added the explicit shim import at test line 6. Merge `27f44fc` combined them. Relative to `b11fa46`, that import is the entire test diff. The shim, its dialog adapter, and the app's dialog renderer are identical at both endpoints. The standard runner already preloaded the shim at `b11fa46` (`dev/tools/run-one-test.sh:16`, `85c401f`). The import activates it for direct Node runs as well. **UNCONFIRMED** how the reported 12/12 run invoked the test or configured the shim.

With its default settings the shim forwards each DOM `app-ask` event to the test's `page.on('dialog')` handler. If there is no handler, the shim dismisses the dialog itself (`dev/app/test/lib/pw-dialog-compat.js:16–23`, `24820e4`). The adapter exposes `kind()` for these synthetic events (`dev/app/test/lib/app-dialogs.js:9–23`). The app builds the controls, dispatches the event, and calls `showModal()`. Answering closes the dialog and clears its contents (`dev/app/app-ask.js:24–44`, shell at `dev/app/index.html:841`).

## 1. Cancel Update now with a Roster draft

- **Failing step.** Line 68 first waits for `#updateBar:not([hidden])`. Line 72 then waits for `#ask[open]`, expects “Unapplied changes”, and line 73 clicks `#ask button:has-text("Stay here")`. **UNCONFIRMED** which wait timed out in this run. The test logger drops the Playwright call log and source location (line 10). The dialog wait fits the code and the other passing update-bar cases. The bar still uses that ID and clears `hidden` when the check finds a new version (`dev/app/index.html:19`, `dev/app/app-update.js:27–30,43–48`).
- **Cause — test.** Update now resolves the draft before saving (`dev/app/app-update.js:62–72`). The app still shows the expected title and “Stay here” button. Its primary button is “Apply and continue” (`dev/app/app-season.js:89–101`). Line 71 replaces the handler installed by `open()` with another unconditional `d.accept()`. After `27f44fc`, the shim invokes that handler for the choice. The adapter clicks the primary button, which applies the draft and retries the update before the test can choose “Stay here” (`dev/app/test/lib/app-dialogs.js:17–23`). The comment about a stubbed save at line 69 is stale. This case cancels at the draft choice.
- **Fix for Sol.** At lines 67–75, keep a dialog listener registered and have it return without answering when `typeof d.kind === 'function'`. Let the existing DOM assertions and “Stay here” click handle the choice. Keep the dirty-state and handoff checks. Rename the case and remove the stub comment to describe the draft cancellation it exercises.

## 2. Recover a malformed carried session

- **Failing step.** Line 82 is the only selector wait in the case. It waits for `#ask[open]`, reads `#ask`, and presses Escape. Since execution reached this wait, the recovery download had already arrived and its filename had passed the assertion at line 80.
- **Cause — test.** The restore path removes the handoff key, tries to open the malformed season, downloads the raw handoff on failure, and calls `App.ask.alert` with “could not be put back” (`dev/app/app-update.js:81–98`). The alert renders an OK button (`dev/app/app-ask.js:27–33`). Under the combination introduced by `27f44fc`, the handler at line 78 records the message and calls `d.accept()`, which clicks OK. The test then waits 500 ms before looking for the already-answered alert (`dev/app/test/lib/app-dialogs.js:17–22`, test lines 78–83).
- **Fix for Sol.** At lines 77–83, leave the synthetic alert open in the registered listener, as in case 1. Read the message in the dialog and dismiss it with the existing Escape step. Remove the unused message array and the 500 ms delay. Keep the download filename and cleared-key assertions.

## 3. Manually save a file with no club year

- **Failing step.** At line 110, the wait for `#ask[open]` completed. The reported failure is the following `page.fill('#ask input', '2026-27')`, the file's only `page.fill`. The TEST save button still requires two presses (`dev/app/app.js:200–208`, `dev/app/app-season.js:443`). The manual save still requests a single text field named `year`, labelled “Club year”, with an OK button (`b11fa46`, `dev/app/app-season.js:363–367,395–401`). Its rendered input is `#askF0[name="year"]` inside `#ask` (`dev/app/app-ask.js:16–22,27–35`).
- **Cause — test.** The adapter reports a one-field form as a `prompt`. The handler at line 103 records that type and accepts the suggested year. The adapter fills the field and clicks OK, and the app clears the input on close (`dev/app/test/lib/app-dialogs.js:14–21`, `dev/app/app-ask.js:41–44,75–80`). That races the test's manual fill and also contradicts the later expectation that `prompts` is empty (line 113). **UNCONFIRMED** exactly when the shim submitted relative to the fill in the captured run. The handler and the DOM step have competed for the same form since `27f44fc`.
- **Fix for Sol.** At lines 102–114, handle native dialogs separately in the existing listener. For a synthetic event, record its kind and return without answering. Assert that the auto-save interval raised zero native or custom questions before the manual save. Then use the existing DOM steps to enter the year and press OK. Retain the assertions for one manual year question across two saves, zero native prompts, downloads, and held Person edits.

## Verification for all three fixes

From the repository root on a Chromium-capable machine, run `sh dev/tools/run-tests.sh update-autosave-browser` with Playwright available. Require the file to report **12 passed, 0 failed**. A skip leaves verification outstanding. Keep the shim enabled so this exercises the failing configuration. Removing the import alone leaves the runner preload active, and removing all dialog listeners triggers the shim's automatic dismissal. **UNCONFIRMED** runtime result after the proposed fixes. This investigation used the supplied output, source, and Git history only.

## Sol change

2026-12-03 · `playtest` · Working tree based on `a65e8ea`

- Roster draft cancellation, lines 67 and 69–72. Renamed the case and replaced the stale save comment. The listener uses the adapter's `kind()` API to leave the app choice open for the existing “Stay here” click. The no-reload, dirty-state, and handoff checks still run.
- Malformed session recovery, lines 79–82. The same guard leaves the alert open for the message check and Escape. Removed the unused message array and fixed delay. The recovery filename and cleared-key checks still run.
- Missing club year, lines 104–113 and 115–118. The listener records app dialog kinds without answering them and tracks native dialog types. Auto-save must raise zero dialogs and trigger zero downloads. The test still fills the year form and checks for one manual question across two saves, zero native dialogs, a download, and no auto-save for held Person edits.

`node --check test/update-autosave-browser.test.js` passed from `dev/app/`. Chromium execution remains unverified. The next check is the targeted browser run above.

Codex usage, 2026-12-03 20:45 EST: `/status` unavailable. Weekly usage and reset time unavailable.

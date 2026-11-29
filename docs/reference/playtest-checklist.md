# Playtest checklist (settings in the file, local save, service worker)

Covers the work on branch `settings-in-file`: commits `f845f7f` (settings in the file), `c5d049e` (local Save as), `d03d762` (Options save-style choice), `93114d4` and `a70ccf3` (service worker and update bar). Not deployed to production.

## 1. Deploy to playtest

1. On the `playtest` branch, from the repository root (where `make-deploy.sh` lives), run `sh make-deploy.sh playtest`. It refuses if a changed script kept its version number. Read its output. (README, "Changing and deploying", step 1.)
2. Commit the rebuilt `deploy/playtest/` with the code (README, "Changing and deploying", step 4). Deploy only when asked. The README's Git note ("Folder layout" bullet) says only `public` goes to `origin main` and a push of any other branch there is a mistake, so check that before pushing. The README does not describe a playtest-branch publish route; a build should change only `deploy/playtest/`.
3. Open `https://<site>/playtest/app/` on a desktop browser and check that the app loads with no error on the page.

## 2. Desktop Chrome (about 15 minutes)

**Settings follow the file**
- [ ] Open the test data file (`dev/test-data/*.json`, or a real file copy). Options: change the club title, the Drive save style and the local save style.
- [ ] Save the file. Open it again in a private window. The title and the choices are the same (they came from the file, not the browser).
- [ ] Storage check (DevTools > Application > Local storage): no `awana.settings`, no `awana-drive-style`, no `awana-updates`, no `awana-autosave`.

**Local save (Chrome and Edge only)**
- [ ] With the local style set to **One file**, press Save. A Save as box appears. Save as `awana-test.json`. The file is written.
- [ ] Change something and save again. No box appears; the same file is written (check its modified time on disk).
- [ ] Press Save, then **Cancel** in the Save as box. The app should still say unsaved changes, and nothing is lost.
- [ ] Open a file from disk, make a change, save. The Save as box suggests the opened file's name (no timestamp).
- [ ] Set the local style to **A new dated file**. Save twice. Two timestamped files are downloaded.
- [ ] In Firefox or Safari (if available): Save downloads a file, with no Save as box. Nothing breaks.

**N86 save receipt (invented TEST data only)**
- [ ] In Chrome, cancel Save as and confirm the receipt and unchanged unsaved count. Try again and confirm the written-file receipt folds into the file info tip.
- [ ] Download a dated copy and use **Check saved copy** with that file and a copy with fewer recorded changes. Make another edit, then use **Download again**. Verify the new copy includes it and the edit stays pending.
- [ ] In Firefox, confirm that Save shows a download receipt and offers the check.
- [ ] In playtest, save to the sibling and confirm the original file’s modified time and contents are unchanged.

**Drive folders**
- [ ] With Drive set up and a file open: choose the club folder and the slides folder. Close the file and reopen it: the folders are the same (from the file).
- [ ] Open from Drive with no file open: the picker starts at Drive, not at a remembered folder.

**Service worker and update bar**
- [ ] Load the playtest app once while online. In DevTools > Application > Service workers: one worker is active.
- [ ] Turn the network off (DevTools > Network > Offline), reload. The app opens. Turn it back on.
- [ ] Deploy a second release (any version bump in `dev/app`, then the build and publish steps in section 1). Reload the playtest page while a data file is open. The update bar appears.
- [ ] Press **Later**. Keep working: nothing changes under you. Reopen the app in a new tab: the new release is used.
- [ ] Press **Update now** with unsaved changes. The file is saved first (Save as box if local single), then the page reloads on the new release.
- [ ] Make an edit, leave it unsaved, press Update now, then Cancel the Save as box. The update must not happen.

## 3. Phone (a Pixel 4 or similar, Chrome for Android)

- [ ] Open the playtest app, open a data file, enter a sign-off for one child, go to Options. The Save-style choice is readable and tappable (at least 44 px).
- [ ] Press Save. No Save as box appears (phones download). The file downloads under the opened file's name, or `awana-<year>.json` for a new file.
- [ ] Turn on airplane mode, close the browser tab, reopen the playtest address. The app opens (offline start after one online visit).
- [ ] Update bar: same as desktop. Update now saves first, then reloads.

### Phone: R12 (touch sizes and the Save bar; no script can do this, use your own phone with the TEST club from Try it out)
- [ ] Attendance for one class: tick ten children with a thumb. Any mis-tap on a name, a tick or Move?
- [ ] To do: type a handbook code, pick a color, tick "read". Does an iPhone zoom when a box is tapped?
- [ ] Uniforms: tap a date box, Today and "no date". Are the date boxes the size the phone draws them (iOS and Android draw date inputs their own way)?
- [ ] Make one edit: does the top bar say "1 unsaved edit" next to Download, readably? Make 20: does the Save bar appear, does it hide anything you need, does Save now save, does Later behave?
- [ ] Turn the phone sideways on Attendance and on a Progress sheet with the bar showing.
- [ ] On club night: was the bar a help or a nuisance during check-in?

## 4. Things to watch for

- The update bar text says "ready" when the version check has not seen a number. That is expected.
- Chrome and Edge only: the Save as box and overwrite. Other browsers download every save.
- An old copy of the app (before this change) that opens a newer file drops the new settings keys when it saves. Expected; it is noted in the changelog.

## 5. When playtest passes

Tell me. Production deploy is only on your say-so, using the build and publish steps in section 1, to the site root.

## 6. Hand checks waiting on a phone or on paper (one list, collected 2026-11-18, BACKLOG N9.4)

The tests cannot do these. Write the date in the last column when one is done; remove a row once it has passed for a whole release.

| Check | Where it came from | Done on |
|---|---|---|
| Chrome Save as, cancellation and checking a dated copy (desktop) | N86 | |
| Firefox download receipt (desktop) | N86 | |
| Save receipt fits and its buttons are easy to tap. Check a copy from Downloads (phone) | N86 | |
| Playtest sibling save leaves the original file alone | N86 | |
| Flag Go after a reload opens the spot (phone) | S8 | |
| Save bar in landscape on a phone; no dark strip | S9 | |
| Flag mode: Esc leaves it; saving a note leaves it | S10 | |
| Volunteer absences: enter, clear, the To do cards (phone) | S11 | |
| Update now returns to the same place (child, sub-tab) | S13 | |
| Uniform flags (phone) | S14 | |
| Phone steppers (UX-03) | UX-03 | |
| Bug button and the Debug tab (phone) | 1.51.13 | |
| Progress sheets draw time on the phone: Debug tab, "Last big draw" | N4 | |
| Installed PWA: opening the app finds a new version once at launch | N5 | |
| Print a notes sheet and write on it: rows tall enough | N1, N16 | |
| 1.51.16 paper: print Puggles, Cubbies and one Sparks attendance sheet; punch them; the holes clear the title. Turn off the browser's Headers and footers and see whether the date line was what you meant | N8, N11 | |
| 1.51.16 paper: print the Coaches notes for Q2 from the same browser and printer that spilled; nothing cut off (send the print dialog settings and the PDF if it still spills) | N16 | |
| 1.51.16 paper: print one Sparks record sheet with a few reviews signed; the review rows are at the bottom and the bands read right | N12 | |
| 1.51.16 paper: print Emergency, Medical and Photos for two classes and lay them on top of each other; the columns line up | N15 | |
| 1.51.16 phone: search a volunteer (Registration opens), step to a child (Progress opens) | N6 | |
| 1.51.16 phone: the splash says when it last checked; airplane mode says it could not | N7 | |
| 1.51.16 phone: add a reply to a report on the Debug tab, mark one Dropped; the two older "answered" reports now show Open | N17, N18 | |
| 1.51.16 phone: flag one child's Date received box; it shows on that child only; open another child and another book tab: nothing; Go from To do opens that child on that part of the tab | N20 | |
| 1.51.16 phone: flag an attendance cell for one night; another night and another class show nothing | N20 | |
| 1.51.16 phone: To do, Hide a note (the card number drops by one, the To do tab number does not change); Show hidden; Unhide; Hide from the child's sheet and from the yellow-flag popup; close and reopen the file: Show hidden is still on | N19 | |
| 1.51.16: the old loose Uniforms flag in the real file: Clear it and re-make it on the child's row | N20 | |
| 1.51.16: Calendar tab, Lessons by week: turn on Puggles only, type a lesson, switch Sparks and T&T off, print Lessons by week | N2 | |

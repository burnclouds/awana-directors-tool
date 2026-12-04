# N87 master plan: Cover this class tonight (substitute packet)

Stage 1 · 2026-11-26 · `playtest` at `eeb9bc7`. Line numbers refer to that commit. Builds on N85 (Open my class, kept class context, Class binder preview with its page list). The N87 entry is not in this worktree's `BACKLOG.md` yet; the wording below comes from the item as assigned. Stage 4 adds or ticks it.

**Revision 1, 2026-11-26, after the owner's answers:** the class choice offers one class or all classes; an empty class prints blank attendance and progress forms; coach notes default to the whole quarter; the volunteer list sorted by assignment or group is a separate proposed item (last section); the quarter-lock prompt stays, unchanged (decided).

**Revision 2, 2026-11-26:** when several classes print, each class is a separate packet and a separate print job, not one combined packet (decided by burnclouds). The coaches notes stay one quarter set, printed once, unless the leader chooses otherwise.

**Item (P2):** a "Cover this class tonight" preset that resolves the chosen night, class, attendance sheet, coach notes and that class's progress page, and lists the included pages before printing. Emergency and medical information stay out unless selected. Acceptance: printed-page checks for a full class, an empty class and a substitute covering two classes; existing binder IDs and saved bundles unchanged. Estimate 2 to 4 days. Privacy moderate: paper leaves the device.

**Ground rules:** invented TEST fixtures only; no real data folder is opened; nothing persistent (the packet lives in page memory, as N85's context does); no new field in the data file, settings, storage, URL, history, location codes or Recent places; `Reports.LIST`, `DEFAULT_BUNDLES()` and every saved bundle unchanged; `deploy/` is not regenerated; no commit or push.

## (a) Existing code this builds on

### Reports and the standard Class binder (`dev/app/reports.js`)

| What | Where | Why it matters for N87 |
|---|---|---|
| `kids(m)` active clubbers, `roomsOf(list)` class order | 13, 18 | A class with no active clubbers produces no rooms, so every per-room renderer prints nothing for it today. The blank-form path below handles that case. |
| `attendance(ctx)` | 59–102 | One landscape sheet per class per 20 rows (`ROWS_PER_PAGE`, line 11); numbered rows, blank write-in rows after the last child; columns are every night of the quarter (the PLAYTEST block at 63–76 adds cancelled nights as "(Cancelled)"). A class with no active clubbers returns `<p class="empty">No clubbers to show.</p>`, which is not a `.sheet`. Titles carry the class name. |
| `binderClass(ctx)` emergency, medical and photos by class | 121–161 | Contact names, phones, medical/allergy notes and No photos, one page per class. This is the page N87 leaves out by default. |
| `progressSheets(ctx)` | 175–198 | One page per child (current book) for Cubbies, Sparks and T&T only; Puggles gets none (184). `opts.books: 'blank'` and `opts.blanks` make blank class sheets, but only for rooms that have children (188, 192). |
| `blankSheet(ctx, room)` | `reports-season.js:163–165` | A blank progress sheet: the title is a write-in line, the class name and the club year; the body is `recordBody(ctx, null, '', { blank: true, group })`, with no child passed. |
| `photos(ctx)` No photos list | 204–209 | Club-wide (ignores `opts.room`) and prints the medical field as "Parent note" (B5, by design). Not offered in the packet. |
| `noteSheets(ctx)` coaches notes | 258–287 | The only "coach notes" in the app: write-in sheets covering every club night of one quarter (Workers not available, supply orders, notes), 14 nights a page. No child or contact data. Not per class. Empty-state text when there is no calendar or no nights in the quarter. |
| `volunteers(ctx)` | 290–300 | Every active volunteer's phone and email, club-wide, sorted by class order then last name. Part of the standard Class binder; not part of the packet. |
| `LIST` | 393–407 | The report IDs. N87 adds none. |
| `DEFAULT_BUNDLES()` | 411–414 | `Class binder` is `{ perClass: true, items: attendance, binderClass, volunteers, progressSheets }`. Unchanged. |
| `tidyBundle` / `bundlesOf(season)` | 415–422 | Saved bundles live in `season.config.bundles`; the packet never touches them. |
| `runBundle(ctx, bundle, quarter, format)` | 431–440 (the `format` hook added by N85 at 431 and used at 438) | Renders a bundle's items in order, adds "Planning Center data as of" under contact pages, and lets the caller post-process each item's HTML. Item fields passed to a renderer are `room`, `group`, `blanks`, `books` (438). N87 adds the item as a third `format` argument and passes one more item field, `blankForms` (both backward compatible; no existing bundle has the field). |
| `api` | 458 | N87 exports one new pure helper, `coverItems` (below). |

### Bundles, the Class binder preview and the N85 transient selection (`dev/app/app.js`)

| What | Where |
|---|---|
| `showTab` closes the transient Class binder when leaving Reports; redraws the My class bar | 481, 497 |
| `RSUBS`, `subOf` (any `bundle:` value is in the Binders group) | 981–982 |
| `classPrint`, `classPrintId = 'bundle:myclass'`, `standardClassBinder`, `isClassPrint`, `classPrintLabels` | 984–993 |
| `binderSel` (Print class binders pop-up result, `bundle:picked`) | 994 |
| `fillReportSel` (Reports list plus the "Print several at once" group: transient class binder, picked binders, saved bundles as `bundle:<n>`) | 1002–1007 |
| `bundleOf`, `printQuarter`, `validClassPrint`, `clearClassPages`, `tagClassSheets` | 1012–1028 |
| `bundleItems` (room applied to perClass items; Puggles drops progress sheets; volunteers stay club-wide) | 1032–1035 |
| `renderBundle` (options, quarter, class picker, invalid-class clear, `runBundle` call with `tagClassSheets`) | 1047–1076 |
| `setPageStyle` (first sheet sets the page; the other orientation gets a named page) | 1078 |
| `BIG_DRAW`, `bigCount` (busy pop-up for many progress sheets) | 1090, 1095–1101 |
| `renderReport` (disables Print and clears the list while a transient draw is pending) | 1102–1125 |
| `printableSheets`, `pagePick` (page-pick `.skip`, page count, the ordered "Included Class binder pages" list, Print enabled only after the list is drawn) | 1127–1153 |
| Location adapter: any bundle reports only `{ bundle: 'active' }`; `open` closes the transient selection | 1264–1280 |
| `closeClassPrint`, `App.openClassPrint` | 1351–1376 |
| `#oRoomSel` change handler | 1378–1385 |
| `syncQ`, quarter pills | 1395–1396 |
| Print button guard and quarter-lock prompt (`TEAM_PAGES` includes `attendance`; Cancel, Print without locking, Lock and print; Lock and print writes the lock to the data file) | 1406–1425 |

### Class context (`dev/app/app-season.js`, `app-todo.js`, `calendar.js`)

- `let myClass = null, closedClassDate = ''` at `app-season.js:12`: module memory only, `{ date, room, gen }`.
- `fileGeneration` (9) increments in `clearReceipt` (30); `setSeason` (31) and `adopt` (40) call `clearMyClass('file')` on a new file; a same-file refresh keeps it.
- `classRooms()` (439–441): classes with at least one active clubber. The My class picker offers only these.
- `App.tonightStrip()` (442–448) using `Calendar.tonightState` (`calendar.js:176–185`): today, then yesterday; `meets`, `cancelled` or `planned` (no club).
- `closedRow`, `myClassNightLabel`, `closedLabel` (449–459); `getMyClass` (460–469) returns `{ date, room, gen, state, entered, missing }` and blanks the date of a night that has become closed; `clearMyClass` (470–477) also closes the transient binder; `goMyClass`/`stepMyClass`/`openMyClass` (478–507); `App.myClass` API (508); picker (511–512); bar (522–549); bar clicks (550–561).
- `quarterOf(date)` (563): the calendar row's quarter, else the app-wide quarter. `nextNight()` (816, exposed as `App.nextNight`): the first club night on or after today.
- Tonight strip in `app-todo.js:112–132`; its click handler at 249 and the picker enable at 182.
- Markup: My class slots at `dev/app/index.html:126, 148, 243`; Reports bar 246–252; `#myClassPages` 254.

The N85 implementation plan (`2026-11-26-n85-tonight-class-impl-plan.md`, steps 2, 4 and 5) sets the rules N87 keeps: context in module memory, reset on file replacement, merge and adopt, kept on same-file refresh; the transient Reports selection is never saved and is independent of saved bundles and Print class binders; the page list carries no child names.

## Design summary

A second transient Reports selection, `bundle:cover` ("Cover a class · packet"), built from an in-memory packet description. It reuses N85's machinery (transient option, `runBundle` with sheet tagging, the numbered page list, the Print guard) rather than adding a report or a bundle. The packet is its own object, not `myClass`, because a substitute may cover two classes or every class, and `myClass` holds one room. When `myClass` is set it seeds the packet's first class and night; opening the packet never changes `myClass`.

```
coverPacket = {            // app.js closure; never serialised
  gen,                     // file generation when opened
  date,                    // the chosen club night (ISO), or '' when the chosen night is closed
  scope,                   // 'one' (one class, with an optional second) or 'all' (every class)
  rooms: [room1, room2?],  // the chosen classes when scope is 'one', in the order chosen; ignored for 'all'
  include: { notes: true, notesEvery: false, attendance: true, progress: true, emergency: [] },   // emergency: rooms the leader ticked
  current                  // index of the class packet shown in the preview
}
```

The classes printed are `rooms` for scope `one`, or `classRooms()` at draw time in class order for scope `all`.

**One packet per class (decided, burnclouds, 2026-11-26).** When more than one class prints, each class is its own packet. The preview shows one class's packet at a time (`current`), and Print prints only that packet, so each class comes out as a separate print job (a separate PDF when saving as PDF). The coaches notes are one quarter set, printed once, in the first class's packet. A **Coaches notes in every packet** checkbox (off by default) is the leader's way to choose otherwise.

`Reports.coverItems({ master, room, include, first })` (pure, node-testable) returns one class packet's bundle items in print order, plus a note when the class prints blank forms or has no progress sheets. `first` is true for the first class's packet:

1. `noteSheets`, first, for the whole quarter of the chosen night, when `include.notes` is set and either `first` or `include.notesEvery` is true. It carries no child data, so the top sheet of a loose packet exposes nothing;
2. then for the class: `attendance` (room), then `binderClass` (room) only if that room is in `include.emergency` and the class has children, then `progressSheets` (room, `books: 'current'`).

A class with no active clubbers gets `attendance` and `progressSheets` items with `blankForms: true` instead (see "Blank forms for an empty class"), and no `binderClass` item, because there is nobody's contact or medical record to print. A Puggles class gets no progress item ("Puggles have no progress sheets"). The bundle passed to `runBundle` is `{ name: 'Cover a class', items }` for the packet shown, with no `perClass`, so the class picker and `bundleItems` room logic do not apply; `bundleItems` returns a cover bundle's items unchanged. The quarter is `quarterOf(coverPacket.date)`. `volunteers` and `photos` are never in the packet.

### Blank forms for an empty class

An empty class is a chosen class with no active clubbers at draw time. It still prints, on blank forms:

- **Attendance.** `attendance(ctx)` gains an `opts.blankForms` branch used only when `runBundle` passes the item's `blankForms`. For that room it runs the normal sheet code with an empty `people` list instead of returning "No clubbers to show". The result is one landscape sheet titled "<class> — <quarter> Attendance", the quarter's dates and mark columns for the class's group, the Color Team column for Sparks and T&T, and 20 numbered write-in rows. Every name, team and tick cell is empty, because no child is passed to `bodyOf`. The subtitle has only the printed date.
- **Progress.** `progressSheets(ctx)` gains the same `opts.blankForms` branch. For that room it returns three `blankSheet(ctx, room)` pages (the existing default for blank sheets), each wrapped in `.onepage`. The title is a write-in name line, the class name and the club year. The body is `recordBody` called with no child and no book (`blank: true`, the class's group), so no sign-off, given or award date is filled in. Puggles still gets none.
- **What they carry.** The class name, the quarter and its club-night dates (attendance) or the club year (progress), and the printed date. Nothing comes from any child's record. The node test renders both blank forms for a TEST class with no active children and checks that no TEST child name, ID or recorded date appears.
- **What does not change.** `blankForms` is read only from the packet's items. No saved bundle has it, and `tidyBundle` does not add it. The Attendance and Progress reports and every existing bundle render as before; this is pinned in (f) 15.

## (b) Included by default, left out

| Page | Default | Reason |
|---|---|---|
| Coaches notes (`noteSheets`) | **Included, once, for the whole quarter of the chosen night** | burnclouds prints a quarter's worth of coach notes sheets, so the quarter is the default scope: every club night of that quarter, 14 nights a page, as the existing report prints them. Write-in only, no personal data. Club-wide, so one copy in the first class's packet even for two classes or all classes, unless the leader ticks **Coaches notes in every packet**. |
| Attendance sheet for each class (`attendance`, quarter of the chosen night) | Included | The substitute marks attendance on paper. Child names and team colors only; blank form for an empty class. |
| Progress sheets for each class (`progressSheets`, current book, one page per child) | Included | "That class's progress page": the substitute signs off on paper. Puggles excluded as today; three blank forms for an empty class. |
| Emergency, medical and photos for a class (`binderClass`) | **Left out; a per-class checkbox, unticked** | Contact phones and medical notes are the most sensitive content in the app and leave the device on paper. The leader must tick each class separately; ticking shows "Contact and medical details for <class> will print." Not offered for an empty class. |
| Volunteer contact list (`volunteers`) | Not offered | Club-wide phones and emails of adults. the owner's request for a list sorted by assignment or group is a separate proposed item (last section), not part of this packet. |
| No photos list (`photos`) | Not offered | Club-wide and prints the medical field (B5). The class's No photos marks are already on the emergency page when that is ticked. |
| Blank incident report, color teams, lessons | Not offered | Outside the item; the leader can still print them from Reports as today. |

## (c) The page list before printing, and changing the selection

- **Panel.** A screen-only `#coverPicker` (`noprint`) above `#myClassPages` in the Reports tab, shown only while `bundle:cover` is the selection:
  - **Night**: a select of the season's counted club nights, labelled with `myClassNightLabel`; the default is the Tonight strip's night if it meets, else `myClass.date`, else `App.nextNight()`. A closed night that was the strip's night appears labelled "Cancelled (reason)" or "No club" so the leader sees why.
  - **Classes**: two choices, both kept: **One class** (a select of `classRooms()`, default `myClass.room` or the Tonight strip pick) and **All classes** (every class with active clubbers, in class order). With One class, an optional **Second class** select (`classRooms()` minus the first, default "None") covers the two-class substitute.
  - **Packet** (shown when more than one class prints): a select "Packet 1 of 2: Sparks A", with Previous and Next buttons, choosing which class packet the preview shows and Print prints. Each packet is marked "printed" on screen after its Print (in memory only), so the leader can see which ones are still to print.
  - **Pages**: checkboxes for Coaches notes (labelled "Coaches notes, whole quarter (Q2), once in the first packet"), **Coaches notes in every packet** (unticked, shown when more than one class prints), Attendance sheets and Progress sheets (all ticked), and one "Emergency, medical and photos" checkbox per printed class (unticked), each with a visible label and 44 px targets at phone width. With All classes the emergency boxes sit in a collapsed "Emergency pages by class" group that is closed by default, so none is ticked by accident.
  Every change updates `coverPacket` and redraws through `renderReport()`, so the N85 pending-draw rules apply (list cleared and Print disabled until the new preview is drawn).
- **List.** `pagePick` (1127–1153) draws the ordered list for the packet shown into `#myClassPages` with heading "Included pages, packet 1 of 2: Sparks A", one numbered entry per included printed sheet. Above it, a one-line summary gives each packet's page count. The list is built from the rendered sheets, not from the item list. `tagClassSheets` becomes `tagSheets(html, id, item)` and adds `data-binder-room` and `data-blank-form`. Labels: "Coaches notes, Q2, page 1 of 1", "Sparks A · Attendance sheet 1 of 2", "Sparks A · Progress sheet 3 of 12", "Sparks A · Emergency, medical and photos", "Sparks C · Blank attendance form", "Sparks C · Blank progress form 1 of 3". No child names or IDs. Under the list are the notes from `coverItems` ("Puggles: no progress sheets", "Sparks C: no active children, so blank forms print") and the excluded content ("Not included: volunteer contacts, the club No photos list", plus "emergency and medical details" for each unticked class).
- **Page pick.** The existing page picker (`.skip`) still removes single sheets; the list follows it, as N85's does.
- **Print.** Prints the packet shown, never several packets at once. Enabled only when the list matches the current preview and at least one sheet is included; the guard at 1407 extends to `bundle:cover`. Opening or changing the packet never calls `window.print()`. The existing quarter-lock prompt (1408–1415) applies unchanged, because attendance is a team page; see (h) 2.

## (d) Edge cases

| Case | Handling |
|---|---|
| **Full class** (more than 20 active clubbers) | Attendance prints two sheets ("page 1 of 2", "page 2 of 2"); one progress sheet per child. The list numbers both. More than `BIG_DRAW` progress sheets uses the existing busy pop-up; `bigCount` sums the cover items' progress sheets. |
| **Empty class** (a chosen class has no active clubbers at draw time: children moved or made inactive after it was chosen, or a same-file refresh removed them) | It prints blank forms: one blank attendance form and three blank progress forms (none for Puggles), carrying the class name and nothing from a child's record (see "Blank forms for an empty class"). Coaches notes still print. The list labels them "Blank". No emergency page is offered for it. With All classes, a class appears only while it has active clubbers (`classRooms()`), so an empty class arises only under One class. |
| **Class with no progress sheet** (Puggles) | Attendance (one box a night) prints; no progress item; note "Puggles have no progress sheets." The Progress checkbox stays ticked for the other classes. |
| **Child with no current book** | Unchanged behaviour of `progressSheets` (first sheet of the group, or the record sheet with no book); no special case. |
| **Substitute covering two classes** | **Two packets, two print jobs** (decided, (h) 1). Packet 1 is Coaches notes for the quarter, then class 1 (attendance, emergency if ticked, progress). Packet 2 is class 2 alone, unless **Coaches notes in every packet** is ticked. Each packet has its own page list and Print. Every attendance and progress page also names its class in the title. |
| **All classes** | One packet per class in class order, each printed separately. The Coaches notes are in the first packet only, unless the leader ticks every packet. Only the packet shown is drawn, so the busy pop-up applies only to a large class. Each packet's list numbers its own sheets. |
| **Two classes in different groups** (for example Puggles and Sparks A) | Each class follows its own rules (Puggles without progress sheets). One quarter for all (the night's quarter). |
| **Chosen night cancelled or no club** | No packet is printed for a closed night: the panel says "<Wed 12/2> is cancelled (reason). Choose a club night." (or "has no club"), the list is empty and Print disabled. Changing the Night select to a meeting night draws the packet. The packet is never silently moved to another night, so a substitute does not print the wrong week's paper. The attendance sheet's existing "(Cancelled)" columns for other closed nights in the quarter are unchanged. |
| **Night becomes closed while open** (cancelled on the Calendar tab) | On the next draw `closedRow(date)` is true: same message, Print disabled. |
| **No calendar, or no nights in the quarter** | `noteSheets` returns its existing empty text (not a sheet), so it is absent from the list with the note "No club nights in Q2 on the calendar." The night select is empty and Print disabled until a night exists. |
| **File replaced, merged or adopted** | `coverPacket` cleared (same places `clearMyClass('file')` runs, `app-season.js:31, 40`, through a new `App.closeCoverPacket?.('file')`); a stale panel action checks `gen` and does nothing. Same-file refresh keeps it and revalidates rooms and night. |
| **Leaving Reports** | The transient selection closes, as N85's does at 481; `coverPacket` stays in memory so the Tonight strip button reopens it with the same choices. **Done** in the panel clears it. My class **Done** does not clear the packet (they are independent). |
| **Draft held on another tab** | Opening the packet goes through `resolveDraft`, like `openMyClass` (500). |

**Entry points.** On the Tonight strip, beside Open my class, a **Cover this class tonight** button. It is enabled once a class is picked, and also shows on Cancelled and No club strips, where it opens the panel with the closed-night message. In Reports, Binders group, a **Cover a class** button lets a leader make a packet ahead of a night that is not today or yesterday. Both call `App.openCoverPacket({ room, date })`; the panel's class choice then switches between One class and All classes.

## (e) Privacy

- **In memory only:** `coverPacket` (night date, scope, chosen class names, checkbox states, the packet shown, file generation) and the on-screen "printed" marks in the `app.js` closure, and the rendered preview in `#report`. Nothing goes into `season` (so `App.snapshotJson()` and the dirty state are unchanged), `config.bundles`, settings, `localStorage`, `sessionStorage`, IndexedDB, cookies, the URL, `history`, location codes (the adapter keeps returning `{ bundle: 'active' }`), Recent places or the Update-now handoff. No network request is made. The one exception is a choice the leader makes: **Lock and print** in the existing lock prompt writes the quarter lock to the data file, as it does for every binder today. The privacy test therefore uses a locked quarter, or chooses Print without locking.
- **Printed:** child names, class, team color and existing attendance ticks (attendance); child names and sign-off records (progress); the write-in coaches notes sheets for the quarter. An empty class prints blank forms with its class name only. Contact and medical details print only for each class the leader ticks, with "Planning Center data as of" and the printed date as today. The volunteer list and the club No photos list never print.
- **On screen, not printed:** the panel and page list (`noprint`), which hold class names and page labels only.
- **Proving test** (in the new browser file): with TEST data, capture before and after a full packet session. The session opens the packet, changes the night, adds a second class, moves between packets, ticks and unticks Coaches notes in every packet, switches to All classes and back, ticks and unticks emergency, page-picks, and prints with `window.print` stubbed on a locked quarter, then chooses Done. The captures are:
  `localStorage` and `sessionStorage` dumps, `indexedDB.databases()`, `document.cookie`, `location.href`, `history.length`, `App.snapshotJson()` byte for byte, `App.dirty()`, `JSON.stringify(App.season.config.bundles)`, `Reports.bundlesOf(App.season)` and `App.locationViews.reports.get()`. All must be equal, and the location view equals `{ bundle: 'active' }` while the packet is open. A `page.on('request')` recorder started after load records zero requests during the session. The packet's own state has only the seven keys above and no person IDs.

## (f) Acceptance criteria

1. With TEST data and a meeting night, **Cover this class tonight** on the Tonight strip opens Reports with `bundle:cover` selected, One class, the strip's class and night, and a preview of Coaches notes, that class's attendance sheet(s) and its progress sheets, in that order.
2. By default no included page contains "Emergency, Medical and Photos", "Medical / allergy notes", "Volunteer Contact List" or "No Photos Please" in print media.
3. Ticking Emergency, medical and photos for one class adds exactly that class's emergency page after its attendance sheet(s); the other classes' stay out; unticking removes it.
4. The numbered page list matches the printed sheets of the packet shown one to one, in order, after every change (night, class, second class, packet, One or All, checkbox, page pick), and holds no child names or IDs.
5. Print is disabled while a draw is pending, while the list is hidden, when no sheet is included, and when the chosen night is cancelled or no club. Opening or changing the packet never calls `window.print()`.
6. **Full class:** a TEST class of 21+ active clubbers prints the quarter's Coaches notes sheet(s) + 2 attendance sheets + one progress sheet per child; the print-media sheet count and the PDF page count equal that total.
7. **Empty class:** a chosen class whose active clubbers are all made inactive by a same-file refresh prints one blank attendance form and three blank progress forms for it (none for Puggles), each titled with the class name. No TEST child name, ID, team or recorded date appears on them, and the Coaches notes still print in the first packet (with two classes, the other class's packet is unaffected).
8. **Puggles:** prints Coaches notes and attendance only, with the "no progress sheets" note.
9. **Two classes:** two packets, each printed by its own Print as a separate job. Packet 1 holds the quarter's Coaches notes and class 1's pages only; packet 2 holds class 2's pages only. No packet contains another class's pages. Each attendance and progress page title names its class, and each packet's PDF page count equals its own list. With **Coaches notes in every packet** ticked, both packets start with the Coaches notes.
10. **All classes:** one packet per class in `classRooms()`, in class order, each printed separately. The Coaches notes are only in the first packet unless every packet is chosen, and no emergency page prints unless a class's box is ticked.
11. **Cancelled / no club:** with the strip night cancelled (and separately No club), the panel names the date and reason, the list is empty, Print is disabled; choosing a meeting night draws the packet.
12. **Coaches notes scope:** the Coaches notes cover every club night of the chosen night's calendar quarter, as many pages as the existing report prints for that quarter, and print once across all packets by default; the quarter is shown in the options summary and the Coaches notes title.
13. A file switch, merge or adopt clears the packet and a stale panel action does nothing; a same-file refresh keeps it; leaving Reports and returning by the Tonight strip button restores the same choices; Done clears it.
14. The privacy capture in (e) shows no change and zero network requests.
15. `Reports.LIST` IDs, `DEFAULT_BUNDLES()` and `bundlesOf` of a TEST file with custom saved bundles are deep-equal to their values before the change. The Attendance and Progress sheets reports for a class with children render byte-for-byte as before. The Reports select's existing option values are unchanged, and `bundle:cover` is absent when no packet is open. N85's Class binder preview and page list are unchanged.
16. At 390 px the panel wraps with no horizontal overflow, every control has an accessible name and a 44 px target, and the page shows zero errors.

## (g) Test plan

All fixtures are the invented TEST file in `dev/test-data` (as `coaches-binder.test.js` and `tonight-class-browser.test.js` load it). Extra children, inactive children and closed nights are made in memory through the `syncFile`/`setClosed` pattern of `tonight-class-browser.test.js:24–35`, with invented TEST names. No real data path is read. Any second TEST file goes in a temporary directory.

- **New `dev/app/test/cover-packet.test.js` (node).** Tests for `Reports.coverItems`: default order; emergency per class; Puggles note; the empty class's `blankForms` items and no emergency item; Coaches notes only when `first`, or in every packet with `notesEvery`; a packet never holds another class's items; volunteers and photos never present. The blank attendance and blank progress forms for an empty TEST class carry the class name, 20 numbered rows or 3 sheets, and no TEST child name, ID or recorded date. `runBundle` with the third `format` argument tags rooms. The test pins `Reports.LIST.map(r => r.id)`, `JSON.stringify(DEFAULT_BUNDLES())`, `bundlesOf` of a TEST season with custom bundles, and the attendance and progress output for a populated TEST class (criterion 15).
- **New `dev/app/test/cover-packet-browser.test.js` (Playwright).** Covers criteria 1–14 and 16: print-media sheet counts and `page.pdf()` page counts as in `print-pdf-n1-browser.test.js`, the privacy capture, the lifecycle and phone width.
- **Unchanged regression files:** `bundles.test.js`, `coaches-binder.test.js`, `reports-season.test.js`, `tonight-class-browser.test.js` (N85 list labels and binder), `todo-tonight-browser.test.js`, `binders-paper-browser.test.js`, `binders-dialog-browser.test.js`, `print-pdf-n1-browser.test.js`, `reports-subtabs-browser.test.js`, `a11y-browser.test.js`.

From the repo root, as each part lands:

```sh
sh dev/tools/run-tests.sh --node-only cover-packet
sh dev/tools/run-tests.sh --node-only bundles
sh dev/tools/run-tests.sh --node-only coaches-binder
sh dev/tools/run-tests.sh --node-only reports-season
sh dev/tools/run-tests.sh cover-packet-browser
sh dev/tools/run-tests.sh tonight-class
sh dev/tools/run-tests.sh todo-tonight
sh dev/tools/run-tests.sh binders
sh dev/tools/run-tests.sh print-pdf-n1
sh dev/tools/run-tests.sh reports-subtabs
sh dev/tools/run-tests.sh a11y-browser
```

The browser tests need Chromium through Playwright. If the sandbox cannot launch it, run them in a normal terminal, and save the full output in a temporary log. The full sweep runs only before a commit, once the owner has confirmed it.

## Implementation outline (for the Stage 2 plan)

1. `reports.js`: `coverItems` (pure); the third `format` argument and the `blankForms` item field in `runBundle` (438); the `opts.blankForms` branches in `attendance` and `progressSheets`. Bump `AwanaVersions`.
2. `app.js`: `coverPacket` state with `scope`, `current` and `notesEvery`, the Packet switcher, `bundle:cover` in `fillReportSel` (only while open), `bundleOf`/`printQuarter`/`bundleItems`/`bigCount` cover branches, `tagSheets` with room and blank-form tags, list labels in `pagePick`, Print guard, `App.openCoverPacket`, `App.closeCoverPacket`, close on leaving Reports and on location `open`. Keep N85's `bundle:myclass` paths unchanged.
3. `index.html`/`style.css`: `#coverPicker` (One class / All classes, Second class, Packet switcher, page checkboxes) beside `#myClassPages`, the Reports Binders **Cover a class** button, How it works line under Club-night helpers; `app-version` per convention.
4. `app-todo.js`: the Tonight strip button and handler (119–123, 249). `app-season.js`: call `App.closeCoverPacket?.('file')` beside `clearMyClass('file')` (31, 40); expose `quarterOf`/`classRooms`/`closedRow` to `app.js` as `App.*` read-only helpers.
5. Shared edits stay outside PLAYTEST guards. Stage 4 owns BACKLOG and CHANGELOG.

## (h) Decisions

Answered by burnclouds on 2026-11-26 and written into this plan: the class choice offers One class and All classes; an empty class prints blank attendance and progress forms; coach notes default to the whole quarter; several classes print as one packet per class (1 below); the quarter-lock prompt stays unchanged (2 below); the volunteer list by assignment or group is a separate proposed item (next section).

1. **Several classes: decided, a separate packet for each class (burnclouds, 2026-11-26).** Two classes or All classes print as one packet per class, each a separate print job, never one combined packet. The coaches notes stay one quarter set, printed once in the first class's packet. The leader can choose otherwise with **Coaches notes in every packet**.
2. **Quarter-lock prompt: decided, keep it (burnclouds, 2026-11-26).** The packet uses the existing prompt with no change in behaviour. the owner's reason: it is a warning, and the reason for it is sound. The attendance sheet prints each child's color team for the quarter. While the quarter is unlocked those colors can still be redrawn, so a sheet printed now may no longer match the record it came from once the colors change. A printed sheet must match the record it came from. The prompt is the existing guard for that: it never locks silently, it offers Cancel, Print without locking and Lock and print, and it is the same rule every binder follows today, so the packet adds no new exception. Mid-quarter, when substitutes usually print, the quarter is normally locked already and the prompt does not appear.

## Proposed separate backlog item (N-ID to be assigned): volunteer contact list sorted by assignment or group

**Not part of N87.** burnclouds asked for this; it is outside the N87 entry, its acceptance criteria are not in (f), and the packet never includes the volunteer list. It needs its own backlog entry, ID and estimate.

- **What:** a sort choice on the existing Volunteer contact list report (`reports.js:290–300`). **By assignment** prints one block per class assignment in class order, with volunteers with no class last; this is close to the current order. **By group** prints one block per club group (Puggles, Cubbies, Sparks, T&T, then other assignments), with a heading for each group and the classes inside it. Names stay in last-name order within a block. Optionally the report could be filtered to one group.
- **Where the choice lives:** the report's options in page memory (like the List order picker), not the data file. The existing default order, the `volunteers` report ID and every saved bundle that includes it (the standard Class binder, the Coaches binder) stay unchanged unless the leader picks the new order.
- **Privacy review (adult contact details):**
  - *Data:* full name, assignment, every phone number and email the volunteer gave Planning Center. These are adults' personal contact details. They are printed in full and leave the device on paper.
  - *Exposure:* grouping does not add data, but a per-group page is easy to hand out or post on a door. The report should keep its printed date and "Planning Center data as of" line so an old sheet is recognisable. Printing for one group only would reduce what each sheet exposes, which argues for the group filter.
  - *Who it is for:* directors and leaders who coordinate volunteers. A substitute covering a class does not need it, which is why it stays out of the N87 packet.
  - *Storage and transmission:* none beyond today's report; the sort choice is not saved and nothing is sent.
  - *Questions for burnclouds when the item is planned:* should the group filter be the default, so the club-wide list is never printed by accident? Should email addresses be optional on a per-group print?
- **Tests when built:** extend `coaches-binder.test.js` (TEST volunteers only) for both orders, the group headings, an unchanged default order and an unchanged Coaches binder bundle.

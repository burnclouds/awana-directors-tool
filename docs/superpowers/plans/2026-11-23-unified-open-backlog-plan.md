# Implementation and test plan for the five open backlog items

November 23, 2026. N71 and N72 share organization access and identity verification. N3 and N72 share the meaning of a scheduled club night. The local half of N72 can ship independently of both. N68 needs evidence before a tuning decision. N3 remains paused for print priorities and N70 remains deferred. Each release can close its own backlog item once its acceptance criteria are met. [Backlog](../../../BACKLOG.md)

## Where the work overlaps

| Items | Shared work | Boundary or dependency |
|---|---|---|
| N71 + N72 | Verified organization identity, authorization, paginated reads, cancellation on file switch, external-to-local person mapping | Build once. Registrations uses a signup and reviewed roster updates. Check-Ins uses selected event sessions and a read-only comparison with separate permissions. Local N72 has no API dependency. |
| N3 + N72 | Valid civil dates, counted meetings, committed schedule and effective season start | Use current calendar helpers now. Extend their tests when N3 adds closures. A generated preview cannot change a review. |
| N68 + N72 | Dated sections, no-known-date markers and attendance quality | Inspect potential data-quality issues before tuning. A legitimate off-night sign-off remains valid. Pace uses attended nights, whereas N72 checks the original date against scheduled nights and Present marks. |
| N3 + N68 | The first meeting and changes to counted nights can affect denominators | Regression-test the historical Pace inputs after generating on a populated file. N68 can proceed on the current calendar. |
| N70 + other screens | Stable navigation to an area and its supported view filters | New screens can opt in after they exist. Delivering the other four items requires no share-code framework. Exclude private child and connection details. |
| N3 + N71 | Existing file intake accepts several CSV types | Keep the Planning Center CSV path. Retiring calendar or other CSV intake requires format-specific checks across picker, drop and mixed batches. Never make roster updates depend on calendar generation. |

## 1. Deliver the local N72 review

Build a pure date classifier over the committed live calendar, effective season start and rollover cutoff. Confirm the season end and the dates covered by the schedule with the director. A partial, stale or conflicting calendar yields a coverage question. An eligible date can follow the final scheduled meeting. Use Calendar.isNight and the actual Present mark separately. Read known dates through Season.signsShown. Show child, book, section and original date for a non-club date or a scheduled night without Present. Both findings are advisory. Recompute after committed edits, Undo, merge and file changes. Keep results in memory. [N72 detailed plan and fixtures](2026-11-23-check-ins-attendance-signoffs-plan.md)

**Acceptance.** In an invented season test inclusive boundaries, carried progress, a hidden bookkeeping date, two sections on one date, an empty attendance sheet, handbook-only attendance, a meeting plus an event, an event alone, closure and Saturday. Confirm separate outcomes for insufficient coverage and a verified off night. Open with a pending draft, compare offline, then undo an edit and switch files. Check that viewing leaves the draft, season JSON, dirty state, History and Undo intact.

## 2. Establish N71 access and field coverage before enabling import

1. From the actual static app origin, test a registered public OAuth client with authorization code and PKCE, exact redirect, state verification, callback recovery, CORS, expiration and disconnect. Request read access appropriate to Registrations. Verify the organization returned by the connection against the leader's selected organization and signup. Test a second organization, a denied scope and a leader with limited permissions. Keep credentials out of the club file, logs, History and deployment sources. If the browser proof fails, keep CSV available and take any proposed service or hosting change to the owner. [Authentication](https://api.planningcenteronline.com/docs/overview/authentication)
2. Use Registrations version 2025-05-01 as the research baseline. Enumerate a selected signup's attendees and check status, selection, emergency contact and registrant contact against a corresponding TEST export. Distinguish purchaser/registrant contact from attendee/guardian contact. Inventory the actual headers accepted by Model.readExport, including dynamic and money columns. For each, record the API field and relationship, CSV equivalent, coverage, and whether a blank is authoritative. Registration custom questions/answers, assignments and add-ons lack a documented equivalent in the research baseline. Keep such fields eligible for a CSV supplement. Ship only mappings proved in the TEST organization. [Registrations API](https://api.planningcenteronline.com/docs/apps/registrations) · [Roster import and export](../../../dev/app/model.js)
3. Stage a source-aware candidate for the existing review, planImport and applyPlan flow. Represent missing, inaccessible, confirmed blank and populated fields distinctly. Preserve local edits, CSV-only fields, unknown columns, and the last captured export used by exportBack. An API fetch cannot reconstruct or replace that capture. Keep the local roster ID frozen through renames and guest conversion. Associate confirmed local IDs with organization, signup and attendee IDs and separately verified Planning Center person IDs. Require review for ambiguous or conflicting links. Design legacy-file defaults, persistence, validation and merge handling for approved mappings.
4. Show organization, signup, filters/status coverage and fetch completeness before Apply. Detect ambiguous scope, cancellation and stale responses. Block missing-person deactivation on partial reads, wrong signup or organization, and unconfirmed coverage. Reuse existing reviewed choices and one labeled History/Undo transaction. Repeat import against the latest committed file before applying a stale preview.

**Acceptance.** Exercise identical and changed rows through both sources, a supplemental CSV followed by API refresh and export-back, two similar siblings, guest conversion, rename, duplicate attendees, same numeric IDs across organizations, denied fields and authoritative blanks. Verify local attendance and progress stay attached to the same ID. Fail page two, rate-limit a retry, switch file or signup mid-fetch, cancel review, repeat an identical import, apply and undo, then save/reopen a legacy and a mapped file. Assert no unintended deactivation, duplicate, lost export cells or credential persistence. Require an owner-approved field coverage table and successful TEST organization round trip before enabling direct updates.

## 3. Add N72 Check-Ins comparison

Reuse the verified N71 connection infrastructure. Independently verify Check-Ins scope and a person's identity across the two APIs. Select the event, period and relevant event times in the confirmed club timezone. Compare only in-season local meetings with confirmed coverage. Fetch every page for every selected time, deduplicate people across times and compare the union of verified identities. Report agreement and both directions of mismatch. Distinguish unmatched guests, ambiguous people, incomplete sessions and unavailable data. Show session scope and retrieval time. Discard raw payloads and leave both systems untouched. [N72 API references, identity rules and test matrix](2026-11-23-check-ins-attendance-signoffs-plan.md)

**Acceptance.** Use two same-day sessions, an unrelated event, a UTC date crossing, duplicates, unmatched guests, incomplete local coverage, failed last page and a verified empty session. A failure or scope change cannot produce an apparent absence. Verify that an inaccessible remote session leaves the local review usable. Test with an authorized TEST event before release.

## 4. Review N68 when evidence is available

Around November 25, ask the director to review Stats > Pace locally against enough actual sign-off and attendance history to cover the relevant windows. Compare aggregate counts for Sparks and T&T, data-entry coverage, intermittent attendance, batch entry, extra credit and classes with too few nights. Record the reviewed period, number of eligible children and nights, and the reason for retaining or changing each proposed cutoff. Keep names and child-level records out of repository evidence.

The current implementation removes no-known-date entries through Season.signsShown. Its numerator can include dated work carried from a prior season. It assigns a core section to the next attended date, falling back to the last attended date. Use a rollover fixture and inspect how much those cases influence the baseline before interpreting flags. Record any proposed scoring correction separately. N72 findings alone never change the calculation. [Pace implementation](../../../dev/app/pace.js) · [Pace tests](../../../dev/app/test/pace.test.js)

**Acceptance.** If evidence is thin, record what is missing and revisit after more eligible nights. An evidence-backed decision to retain thresholds completes the review. If a change is approved, record it separately, test observations just below, equal to and above each changed boundary, and verify minimum nights, list precedence, quiet periods and extra-credit exclusions. Compare the Stats, Progress sheet and report watch-list outputs on the same TEST fixture.

## 5. Resume N3 after the print priority is released

Use the original generator and print design together with the newer active-file protections. Generate from weekday and first/last dates, propose holiday breaks for manual choice, permit corrections, themes, extra events, closures and quarter boundaries. Preserve existing lessons and PDF links. Verify the planned-break and unplanned-cancellation lesson rules per group. Preview a detached candidate. Preserve recorded dates, held-night history, locks and effective season classification. Show affected dates and reasons before committing to the live calendar. Apply once with Undo. Recheck after draft resolution or file change. Use the same impact checks for grid edits, rolling dates, remaining replacement paths, file merges and Drive retries. [Generator, lessons and printed calendar](2026-11-18-calendar-maker-plan.md) · [Activity protection and merge tests](2026-11-23-calendar-generation-safety-plan.md)

**Acceptance.** On an empty file generate and print the expected nights, breaks, quarter endings and lessons, and check the Coaches binder. On an active file change weekday and range across attendance, games, awards, team moves and locked quarters. Verify no records shift or disappear, including a legitimate off-night sign-off. Test rollover, same-date events, cancelled preview, single Undo, save/reopen, conflicting file merge and automatic Drive retry with activity added on the other copy. Run local N72 and Pace against the historical nights before and after generation. The director decides when to resume and confirms the outstanding bundle and correction choices in the original plan. Choose the release number at shipment.

## 6. Implement N70 only when taken off deferral

Let the Bug button capture a portable location, display it for copying, and leave sending the description and code to the user. In Debug, decode a bounded, versioned format with an explicit allowlist of screens, stable targets and view-only filters. Restore attendance date, class and status or report and quarter in dependency order. Resolve against options in the open file, highlight the closest available target and identify each skipped filter or target. Keep names, free text, roster IDs and organization-specific identifiers out of general codes. Exact-person navigation remains a separate optional decision.

Existing flag Go navigation accepts a select ID and dispatches change. Some change handlers edit settings or records. Build explicit view navigation methods for permitted filters. Never pass an external code to generic DOM selection, event dispatch or a mutating editor. Respect pending drafts and preserve saved defaults, file state and History. Decide with the director how historical reports are presented before changing the Bug button. [Existing flag navigation](../../../dev/app/app-flagmode.js)

**Acceptance.** Round-trip on desktop and phone across two unrelated TEST organizations and an incomplete file. Cover missing date, class, quarter and target, changed report options, unknown version, oversized or malformed text, settings-control IDs and markup. Check accessible highlight/fallback, copy failure with manual selection, and pending drafts. Inspect the code for private values. Compare JSON, preferences, dirty state, History and Undo before and after capture and open.

## Release decisions and verification

| Decision | Owner or evidence | Blocks |
|---|---|---|
| Season end for editable/nonstandard years, reliable calendar coverage, timezone and included Check-Ins sessions | Director confirms review boundaries and session scope | Affected N72 classifications |
| OAuth registration, redirect origins, TEST signup/event access, field coverage and accepted CSV gaps | App maintainer and authorized organization leader | Remote N71/N72 release only |
| Sufficient dated history and whether to change thresholds | Director, around November 25 or later | N68 decision only |
| Resume calendar work and choose remaining bundle, lesson and deliberate date-correction behaviors | Director after print priorities | N3 implementation |
| Schedule share-code work and decide how existing bug reports remain accessible | Director | N70 implementation |

For each enabled slice, use invented TEST data for pure Node rules and mocked browser flows. Run targeted tests first, then `sh dev/tools/run-tests.sh --node-only` and `sh dev/tools/run-tests.sh` from the repository root. Verify the relevant browser tests actually run and record skips or environment failures separately. For a shipping change update the backlog, changelog, user help, data-format documentation if applicable and test list. Rebuild with `sh make-deploy.sh`, inspect generated output and verify print/phone or TEST organization behavior as applicable. Keep drive-config.js empty. Follow the existing names check and separate authorization for publication.

The waiting entries about a private names check, version-history publication, phone checks and N62 coloring sheets retain their existing owners. They add no sixth implementation item. Planning Center Calendar integration, taller attendance rows and the B5 print-field decision remain outside scope. The local calendar supplies N72's schedule.

## Four agent briefs for a future parallel start

Prepared for dispatch. Start only after the owner asks to launch the agents. Preserve N3's pause, N70's deferral and N68's evidence requirement.

### Agent 1 · N72 sign-off review and Check-Ins comparison, with N68 evidence review

- Implement the local classifier and advisory review in section 1. Own the sign-off review logic and tests. Reuse the existing season start, scheduled-night and Present rules. Treat incomplete calendar coverage as unknown and leave final end-date behavior pending the director's decision.
- Develop the Check-Ins comparison against mocked session and identity inputs. Use Agent 2's connection and identity interface once agreed. Keep session matching, pagination completeness and discrepancy wording in this brief. Enable the live path only after N71's organization access and identity verification are available.
- Prepare the N68 comparison procedure and synthetic rollover fixture. Run the threshold review when enough real history is available locally. Report baseline effects and aggregate evidence. Threshold or scoring changes require a separate decision.
- Hand off focused tests for rollover, no-date marks, scheduled nights with an empty sheet, partial Check-Ins coverage and refresh after a committed calendar change or Undo.

### Agent 2 · N71 Planning Center Registrations and shared access

- Own Planning Center authorization, the read client and the source-aware Registrations import adapter. Begin with the deployed-origin PKCE proof and the API-to-CSV field comparison. Preserve optional CSV imports, the last captured CSV, local record IDs and review-before-apply behavior.
- Agree on the connection and identity interface with Agent 1 early. It should expose verified organization and person identity, completed or incomplete reads, and cancellation when files change. Check-Ins owns its event and session selection and explicitly requests its own scope.
- Hand off the TEST field-coverage matrix, permission findings, and focused import tests for page failure, conflicting identities, CSV supplementation and Undo. Enable the import after the field and authorization gates in section 2.

### Agent 3 · N3 calendar builder and active-file safeguards

- Once the director releases the pause, own calendar generation, protection of recorded nights and quarters, and the detached preview. Begin with the pure generation and impact logic and its tests. Then connect the Calendar editor, date rolling, replacement paths still supported, file merges and Drive saves. Add the calendar print report and lesson behavior from the N3 plans.
- Share the calendar classification contract and fixtures with Agent 1. The same committed calendar should drive calendar safeguards and N72 review. Include a cross-feature test for apply, Undo and rollover.
- Hand off tests for blank and active files, preview cancellation, protected date and quarter changes, concurrent activity, and print layout.

### Agent 4 · N70 portable location codes

- Once the director lifts the deferral, own Bug capture, Debug code entry, the versioned codec and permitted view-only navigation. Restore supported filters and report unavailable targets. Keep exact-person navigation out of this slice and settle how existing reports are shown before changing the Bug workflow.
- Build and test against existing screens first. Coordinate any new targets with their owners at integration time. Verify codes work across unrelated and partial files and that decoding and navigation leave records, saved preferences and drafts intact.
- Hand off codec and browser tests for malformed input, missing filters, safe fallback, keyboard and phone use, and preservation of saved state.

### Coordination for parallel work

Start from the same approved baseline in isolated worktrees and preserve existing local edits. Each agent owns the feature logic and closest tests above. Bring proposed changes to shared entry points, navigation, storage schemas and documentation to the coordinator before integration. The coordinator handles script registration, version stamps, shared help, backlog updates and deployment output. Review and integrate the shared connection contract before wiring up live Check-Ins. After calendar integration, run the joint N3/N72/Pace checks. Report each slice's changes, test results, open decisions and any shared-file edits needed.

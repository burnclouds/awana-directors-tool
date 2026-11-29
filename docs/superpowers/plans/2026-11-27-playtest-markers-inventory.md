# Playtest marker inventory

T4 audit of the `playtest` working tree at `eeb9bc7`, including the current local source edits. The line numbers refer to that working tree. The live source transform applies to top-level `dev/app/*.js` and `dev/app/*.html`. Each delimited block counts once, and each inline marker counts once, including the startup guard nested in `app.js:3–8`. [Backlog finish plan, T4](2026-11-27-backlog-finish-plan.md#t4-playtest-block-inventory-astra-sol-promotes-opus-reviews) · [Live source transform](../../../make-deploy.sh#L503)

**44 markers across 12 files.** Make 19 live code, keep 25 playtest-only, remove 0. N3 covers the cancellation and first-night follow-up. N70 and N72 have no markers matched by this transform. N71 and N72 Phase B still follow the release plan’s disabled-state checks.

The playtest-channel briefs have no standalone backlog ID. The table gives the brief or feature for those rows. N74 is the related builder guard, N86 added save-receipt handling to existing save paths, and N89 covers publishing the demo assets. [Playtest channel](2026-11-24-playtest-channel.md) · [Channel fixes](2026-11-24-playtest-fixes.md) · [Merge export](2026-11-24-playtest-merge-export.md) · [Cancellation brief](2026-11-25-cancellation-checkbox-brief.md) · [N89 demo assets](2026-11-26-n89-playtest-demo-master-plan.md)

| File and line | Feature | Backlog item | Recommended action |
| --- | --- | --- | --- |
| `dev/app/app-drive.js:46–48` | Refresh the playtest destination label when Drive UI state changes | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app-drive.js:91` | Namespace the remembered Drive file key | Unnumbered, channel fixes | Keep it playtest-only |
| `dev/app/app-drive.js:97–117` | Open Drive selections with playtest sibling lookup and retain the save destination | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app-drive.js:429–431` | Clear the Drive save indicator when a local playtest file opens | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app-merge.js:113–119` | Disable Export local copy in calendar merge review to protect the playtest season copy | Unnumbered, merge export safeguard | Keep it playtest-only |
| `dev/app/app-season.js:37–39` | Define the helper that clears the playtest save target | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app-season.js:40` | Clear the prior playtest save target when adopting a season | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app-season.js:372–378` | Route season saves through the playtest copy writer and pass receipt details | Unnumbered, playtest channel, updated by N86 | Keep it playtest-only |
| `dev/app/app-season.js:1590–1596` | Back up the playtest season before History restore and open the normal backup branch | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app-season.js:1599–1601` | Close the normal backup branch in the playtest History restore flow | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app-tools.js:166` | Show playtest browser storage keys in Debug | Unnumbered, channel fixes | Keep it playtest-only |
| `dev/app/app-tools.js:210–212` | Block READABLE export from overwriting the playtest season copy | Unnumbered, channel fixes | Keep it playtest-only |
| `dev/app/app-update.js:14` | Namespace the reload handoff key | Unnumbered, channel fixes | Keep it playtest-only |
| `dev/app/app-update.js:64–69` | Ask playtest users with an open season to save, reload and reopen to reconnect the destination | Unnumbered, playtest update channel | Keep it playtest-only |
| `dev/app/app.js:3–8` | Initialize the playtest helper, save target and serialized write queue | Unnumbered, playtest channel, related to N74 | Keep it playtest-only |
| `dev/app/app.js:5` | Fail startup if the playtest helper is missing | Unnumbered, playtest channel, related to N74 | Keep it playtest-only |
| `dev/app/app.js:17` | Limit retired-key cleanup to playtest browser storage | Unnumbered, channel fixes | Keep it playtest-only |
| `dev/app/app.js:71–73` | Route JSON downloads to the playtest copy writer | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app.js:106–159` | Track and label the playtest destination, serialize sibling writes, and record the save outcome | Unnumbered, playtest channel, updated by N86 | Keep it playtest-only |
| `dev/app/app.js:1885–1893` | Define the Cancelled checkbox and disable it for planned no-club rows | N3, cancellation follow-up | Make it live code |
| `dev/app/app.js:1914–1918` | Render the Cancelled checkbox beside each calendar state control | N3, cancellation follow-up | Make it live code |
| `dev/app/app.js:2025–2030` | Clear transient calendar notices on refresh, including after Undo | N3, cancellation follow-up | Make it live code |
| `dev/app/app.js:2063–2065` | Suppress generic notices when the checkbox flow supplies its own | N3, cancellation follow-up | Make it live code |
| `dev/app/app.js:2099–2125` | Review and commit checkbox cancellations or restorations with stale-state and notice checks | N3, cancellation follow-up | Make it live code |
| `dev/app/app.js:2203–2216` | Route a checkbox toggle through the structural calendar edit | N3, cancellation follow-up | Make it live code |
| `dev/app/app.js:2367–2372` | Require a valid destination when importing a playtest season and attach that destination after open | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app.js:2384–2416` | Open playtest imports from a chosen folder and wire the Import buttons to the picker | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/app.js:2425–2427` | Give the demo JSON a playtest copy name and demo save handling | Unnumbered, playtest demo handling, related to N89 | Keep it playtest-only |
| `dev/app/calendar-safety.js:335–418` | Calculate the cancellation or restoration summary, including changes to season start and grace | N3, cancellation follow-up | Make it live code |
| `dev/app/calendar-safety.js:420–422` | Expose the cancellation summary to the calendar editor | N3, cancellation follow-up | Make it live code |
| `dev/app/calendar.js:42–44` | Remove a stale Recorded Night flag when setting Cancelled so the edit can recalculate it | N3, cancellation follow-up | Make it live code |
| `dev/app/drive.js:83–110` | Look up the sibling by name and parent and retrieve Drive parent metadata | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/drive.js:158` | Namespace pending and corrupt Drive recovery entries | Unnumbered, channel fixes | Keep it playtest-only |
| `dev/app/drive.js:490` | Expose the playtest Drive sibling lookup and metadata helpers | Unnumbered, playtest channel | Keep it playtest-only |
| `dev/app/reports-season.js:160–166` | Add cancelled dates to individual printed progress records while retaining sign-offs | N3, cancellation follow-up | Make it live code |
| `dev/app/reports-season.js:241–243` | Format the cancelled-date notice used by season reports | N3, cancellation follow-up | Make it live code |
| `dev/app/reports-season.js:247–261` | Show attendance recorded on cancelled dates and exclude those dates from the held-night count | N3, cancellation follow-up | Make it live code |
| `dev/app/reports.js:67–70` | Select meeting and cancelled rows for the printed attendance quarter | N3, cancellation follow-up | Make it live code |
| `dev/app/reports.js:76–80` | Align printed attendance columns and recorded marks to the selected dates and label cancellations | N3, cancellation follow-up | Make it live code |
| `dev/app/reports.js:489–492` | Expose the shared cancelled-date list for season reports | N3, cancellation follow-up | Make it live code |
| `dev/app/season.js:807–814` | Define the rule that adult awards alone do not qualify a closure for attendance grace | N3, cancellation follow-up | Make it live code |
| `dev/app/season.js:816–818` | Apply the activity rule when calculating attendance grace dates | N3, cancellation follow-up | Make it live code |
| `dev/app/season.js:1517–1527` | Move season start to the next counted night after an opening cancellation, subject to the carry-forward cutoff | N3, first-night follow-up | Make it live code |
| `dev/app/season.js:1803–1805` | Expose the grace dates used by the cancellation summary | N3, cancellation follow-up | Make it live code |

Promote the 19 N3 blocks together so their UI handlers, report helpers and season APIs ship in the same build. Keep both pieces of the gated History restore branch together. After DT approval and implementation, T4 calls for a scratch live build and the existing channel-safety tests. [Backlog finish plan, T4](2026-11-27-backlog-finish-plan.md#t4-playtest-block-inventory-astra-sol-promotes-opus-reviews)

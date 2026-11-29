# Backlog items closed 2026-11-29

Moved from `BACKLOG.md` after closure. Publication notes are preserved below.

- [x] **N86. Save receipt and saved-copy check. P1.** Closed 2026-11-26 on playtest (48eed0f). At save time show a compact receipt: destination type, time, unsaved drafts, and the outcome the app can establish. A browser download cannot confirm where the file landed, so offer **Check saved copy**: the leader picks the downloaded file and the app checks the club year and change count in memory, without storing anything. A cancelled picker keeps the unsaved state. Acceptance: download, picker cancel, Drive refusal and the playtest sibling-copy case. Estimate 3–5 days.
  <!-- publish: Save receipt and saved-copy check | After a save, show where the file went and let the leader check a downloaded copy in memory before relying on it. -->
  - **Stage:** 3 implementation and focused tests. Stage 4 owns review and closure.

- [x] **N90. One handoff file per task. P3.**
  <!-- publish: private -->
  - **Stage:** Cutover complete for 1.51.22. See the [handoff index](../handoff.md).

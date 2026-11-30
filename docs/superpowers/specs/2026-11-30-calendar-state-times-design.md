# Calendar tab: cancelled state, no-club times, default club times

Date: 2026-11-30
Status: approved in conversation (short design)

## Intent

On the Calendar tab's Dates view, a planned no-club night (a holiday or generated break) is not a cancellation, so the tab should not offer to cancel it. Start and End times only make sense on nights the club meets. Club times are usually the same every week, so the file should supply a default and a night should only need typing when it differs.

## Goals

- A planned no-club night offers only "No club" in its State control. No Cancelled option, no reason box.
- A Cancelled row stays visible as cancelled, with its reason, and can be reopened to Meets or No club.
- Start and End time boxes appear only on Meets rows.
- One default start and end time per season, set in the season config.
- A Meets row with blank times shows the default in grey. Typing a time overrides it for that night. A "Use default" control clears the override.

## Non-goals

- No change to the file format, the Lessons by week view, reports, or validation.
- No per-weekday or per-group default times (a single default pair for now).

## Anti-goals

- A planned break must never be turned into a cancellation by accident.
- Changing the default must not silently change nights that have their own typed time.

## Constraints

- Cancellation is stored as a `Cancelled` value on a No Club row (`stateOf` in `dev/app/calendar.js`). A planned break has no `Cancelled` value. The UI decides from the data; no new column.
- Default times live in the season config, alongside `clubDay`.

## Approaches

Considered: (a) a default per row written into the file on each night; (b) a season-level default read at render time with per-row overrides. Chose (b): one place to change, and blank means "use the default", so a later default change reaches every night not yet overridden. Option (a) would have copied the time into every row and made changes tedious.

## Parts as decided

- **State control** (`renderCalendar`, `dev/app/app.js`): no-club rows without `Cancelled` offer only "No club". Cancelled rows offer Cancelled, Meets and No club. Meets rows offer Meets, No club and Cancelled.
- **Times:** shown only for Meets rows. Blank Start or End on a Meets row displays the season default in grey. Input saves only when the user types or clears.
- **Default times:** new season config keys for default start and end, edited next to Club day.

## Calls made by me (not agreed with the user by name)

1. A cancelled night can be reopened to Meets from the Dates view.
2. Default times apply to Meets rows only; Cancelled rows show no times.

## Left to the builder

- Exact control for "Use default" (button or clearing the input).
- Whether the default is validated with the same `validTime` rule as row times.
- Version bump and CHANGELOG entry.

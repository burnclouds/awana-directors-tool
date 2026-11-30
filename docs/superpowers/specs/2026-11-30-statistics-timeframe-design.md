# Statistics tab: time-frame filter

Date: 2026-11-30
Status: proposed (short design), awaiting approval

## Intent

Every statistics section should answer for a chosen time frame, and default to this club year. Earlier club years' work is carried into the file and should not read as this year's pace, attendance or awards.

## Goals

- One time-frame control at the top of the Statistics tab, applied to every section:
  - **This quarter:** from the first club night of the current quarter up to today (the quarter of the latest club night on or before today, as `currentQuarter` already works out).
  - **Club year to date:** from the first club night of this season up to today. Default.
  - **All time:** everything the file holds: this year's nights and records, plus carried totals from earlier years.
- Future-dated sign-offs and attendance produce a warning on entry, and are never counted as work done.

## Non-goals

- No importing of older year files to add per-night history. Import already exists and is not changed here.
- No change to the file format.

## Anti-goals

- "All time" must never show a per-night pace for earlier years that the file does not hold.

## Constraints

- A file holds one club year. Earlier years are carried in as totals (`pastTurnout`) and as the carried awards and sign-offs, which `seasonStart` and `config.carriedThrough` already mark.
- Night by night already has Whole season and Q1–Q4 buttons; those become part of the same control.

## Approaches

1. **One control, scope passed into every section (recommended).** Each section takes the same time frame and filters its own dates. One place to change, and every section agrees.
2. **A control per section.** More flexible, but easy for sections to disagree on the same screen.

Chose 1.

## Parts as decided

- **Frames:** this quarter, club year to date (default), all time.
- **All time:** this year's dated records plus the carried totals. Carried totals are labelled as carried, with no per-night pace for earlier years.
- **Future dates:** a sign-off or attendance dated after today gets a warning on entry. The statistics never count it.

## Calls made by me (not agreed with the user by name)

1. The control is a single row of buttons at the top of the Statistics tab, next to the existing sub-tabs.
2. "Today" means the device's local date.
3. The Night by night Q1–Q4 buttons are replaced by "This quarter" plus the quarter choice inside the same control.

## Left to the builder

- Exact wording and layout of the control.
- Where the future-date warning appears (Validate tab or on entry).
- Version bump and CHANGELOG entry.

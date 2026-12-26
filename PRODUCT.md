# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary:** a field crew of three on an overseas work trip, each on their own phone. They log work and spending while doing something else:
  - on site, one hand free, sometimes wearing gloves, between data-collection runs
  - in a ride or at the lodging, sorting receipts and writing the day's report
  - late at night right after clock-out, tired after a 12–14 hour day
- **Secondary (readers, not users):** the company and client contacts who receive the daily and period reports. The crew copies the reports and sends them by messenger or email; these readers never open the app.

## Product Purpose
Field Log keeps one trip's expenses and working hours in one place, so the crew can settle expenses and report hours without rebuilding them from memory. It:
- reads receipts from photos, PDFs and Gmail
- tracks clock-in, breaks and clock-out against Korean labour rules
- logs site issues and data-collection minutes
- assembles daily and period reports

Success means every day closes with correct hours and receipts, and a report that can be sent without editing.

## Positioning
It is built around one crew's real trip: Uber arrival times fill in clock-in and clock-out, and the day is checked against the Labour Standards Act break rules and the 52-hour week. Spending is split between a team daily limit and actual-cost transport and lodging. Issues that stopped work are kept apart from issues that only slowed it. A generic expense or timesheet app does none of this.

## Operating Context
- It runs as a single-file claude.ai artifact. The team's shared data lives in the artifact database, and receipts in artifact assets.
- Gmail receipts (Uber, Uber Eats and others) arrive through the viewer's Gmail connector.
- Reports leave the app as copied text or exported files and are read in messengers and email.
- It is used again on later trips, by other teams and at other sites. After this trip it is also a public portfolio piece: a demo with made-up data and a case study.

## Capabilities and Constraints
- The UI language is Korean.
- Times are local to the trip site.
- Automatic processing may never move a clock-out earlier. A recorded clock-out may only stay or move later unless a person enters it.
- The 근로기준법 54조 break auto-fill rule stays as it is. Only how it is shown may change.
- The page swipe that changes tabs stays.
- Several phones edit the same day at once, so a save must never erase a field another person entered.
- The public repo, demo, screenshots and tests never contain real names, accounts, card digits or real receipt values. The demo uses `demo/seed.json` (made up).

## Brand Commitments
- The name is Field Log in English and 출장 경비 장부 in Korean.
- The voice is plain Korean sentences that say what happened and what to do next.
- **Look (chosen 2026-12-26):** the Google / Material 3 standard, done properly. The craft bar is the Gemini app, Google Calendar and Google Wallet. The AI gradient is reserved for things Claude does (reading receipts and mail, drafting reports).

## Evidence on Hand
- Live demo with made-up data: https://leebeanbin.github.io/field-log/
- Case study (Korean) in `docs/case-study`, and the version history of 55 changes over 7 days in `docs/evolution` and `docs/CHANGELOG.md`.
- Tests: unit and mutation tests of the calculations, Playwright browser tests and axe checks (`harness/`).
- There are no testimonials, metrics or client logos to show, and none should be invented.

## Product Principles
1. The day must close correctly: hours, breaks and receipts are right before anything looks good.
2. One hand, one glance: the next action is reachable by thumb and readable at a glance, even when tired.
3. Never take time away silently: anything that lowers recorded hours is shown and can be undone.
4. A report is ready to send: what the crew copies out reads well in a messenger without editing.
5. Shared truth: three phones see and keep the same record.

## Accessibility & Inclusion
- KWCAG 2.2 and WCAG 2.2 AA, with 44×44pt touch targets.
- Works at the largest text size and in light and dark themes.
- Status is never shown by colour alone.
- See `docs/ACCESSIBILITY.md`.

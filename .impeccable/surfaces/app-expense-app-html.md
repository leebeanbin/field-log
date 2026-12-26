---
version: 1
slug: "app-expense-app-html"
primary_target: "app/expense-app.html"
related_targets: []
---

# Surface brief: Field Log app (all tabs and sheets)

Scope: the whole phone app in app/expense-app.html (src/**): 오늘 · 기록 · 분석 · 보고 tabs and every sheet.
Mode: Operate. Audience and job: PRODUCT.md ## Users.
Must keep: every current feature and flow; the page swipe between tabs; the 근로기준법 54조 break auto-fill rule (display may change); clock-out never moves earlier by automation.
Fix list: critique 2026-12-26 F1–F31 (minus F22) and audit 2026-12-26 items.
Craft bar: Gemini app, Google Calendar, Google Wallet.

## Direction contract
- THESIS: The Google standard, done properly. Material 3 surfaces, shape and type scales applied without exception, and colour only where it means something. It refuses the half-Gemini look of today's build, where the AI gradient decorates the date, the + button and progress bars.
- OWN-WORLD: White ground with tonal surfaces (#F0F4F9 / #E1E7EF) and one primary blue (#0B57D0) with its container (#D3E3FD). The AI gradient (blue, violet, rose) appears only on things Claude does. Shape scale: full pill for buttons, chips and icons; 28 cards; 16 list ends with 4 inner segments; 16 for the + button. Spacing on a 4px grid with a 16 gutter. Type: Roboto Flex plus Noto Sans KR, tabular numerals, an M3 type scale. Status colours (amber shortfall, red error, green done) only where they carry meaning.
- STORY: A crew member glances and knows today's collection goal, worked hours after the break and what is left. They log a break, a receipt or an issue one-handed from the bottom dock, close the day without surprises, and are handed "일일 보고 보내기".
- FIRST VIEWPORT: Top bar (trip chip, search, help, settings). Date title with 일차, then the date chips with ⚑. The collection-goal card (28): total/goal, progress, today's shortfall row. The 오늘 한눈에 segmented list: timeline, expenses, collection. The bottom dock: worked time after the break with its source, 휴게 | 지금 퇴근 | +, and the tab bar. The primary action is 지금 퇴근 in the dock.
- FORM: canon (the category standard), chosen by the user; seed:0e2994b5571995b7
- FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

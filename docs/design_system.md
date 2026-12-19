# Wani design system

Version 1 · Stage 1 output · written for the threads that build Summary, Income, Expenses, Investments and Savings.

**How to use this file.** Follow it exactly. If a page needs something it does not cover, add it to the "Open items" list in section 14 and tell the coordinator, rather than inventing a one-off.

**Visual references** (open these next to this file):

| What | Where |
|---|---|
| Locked style, all five pages, light and dark | [Wani – final style](https://claude.ai/artifact/5EFzwFGm3gGuoC3HkLNkMr) · source `artifacts/final.html` |
| Shared components and states | [Wani – components and states](https://claude.ai/artifact/6BpyNUjYsJYEZbmDRHBM2D) · source `artifacts/components.html` |
| Audit reports | Kept in the project files (`design/reviews/`), not in the repo |

The CSS in `final.html` and `components.html` is the reference implementation. The values below are copied from it. If this file and the artifacts ever disagree, the artifacts win and this file is wrong, so fix it.

---

## 1. Principles

1. **A quiet page.** It should feel like a Notion page. It is flat, uses hairline borders, has no heavy shadows, no gradients as decoration, and no identical-card grids. Structure comes from spacing, rules and type.
2. **Colour carries meaning.** Colour is used for one thing: telling the four money areas apart, plus a small reserved set of status colours. Nothing is coloured just to look nice.
3. **Plain words.** Sentence case everywhere. Say what happened in normal language ("You spent $2,400 on rent this month"), not jargon.
4. **Numbers are the content.** Amounts are the biggest, clearest things on the screen.
5. **Weekend-habit pace.** The app is opened once or twice a week. Pages open on the "what do I need to do now" view and show what changed. They do not rely on live notifications.
6. **Nothing is lost silently.** Every delete has Undo. Every save says what saved. Every error says what happened and how to fix it.

## 2. Locked choices

These were decided by Rahul. Do not reopen them in a page thread.

| Choice | Decision |
|---|---|
| Direction | "A · Quiet Page" (Notion-like, flat, hairline borders) |
| Font | **Inter** only. One family for headings, body and numbers |
| Colour strength | **Rich** (tints at 20% and lines at 40% in light mode) |
| Numbers | **Sans** (no serif numerals) |
| Themes | Light and dark, both fully designed. Follow the system setting by default, with a switch in Settings |
| Density | Comfortable (38px rows). Compact (32px rows) exists as a setting for long lists |
| People | Icons, never colours (section 9) |
| Categories | Plain text labels, never colours (section 4.5) |
| Currency display | CAD at entry everywhere. "Today in CAD" only on savings and investments (section 8) |
| Log and Analyze | Tabs on each page (section 10) |

## 3. Tech mapping

Stack is React, TypeScript, Vite, shadcn/ui, Tailwind, Motion, Lucide and Apache ECharts.

- Define every token below as a CSS custom property on `:root` (light) and `[data-theme="dark"]` (dark). Map Tailwind's theme colours to these variables. Do not hard-code hex values in components.
- Page colour: set `data-page="income|expenses|savings|investments|summary"` on the page wrapper. That sets `--role` and `--role-ink` (section 4.3). Components use `var(--role)` and never name a money colour directly, except tags and tiles, which take `--h` from the area they describe.
- shadcn/ui components are restyled to match the tokens, with radius 6px and hairline borders. Keep their accessibility behaviour (focus trap, keyboard) as is.
- Icons are Lucide at stroke width 1.8 (2 inside tiles and status chips). Sizes: 17px sidebar, 16px tiles, 24px page icon, 13 to 14px inline status.
- **Font file:** self-host one Inter variable `woff2` (weights 400 to 700) in the app bundle. The app is local and may be offline, so no Google Fonts link in production. The preview artifacts use Google Fonts only because they are web pages.
- Body font features: `"calt" 1` only. Do **not** set `tnum` or `cv11` globally (section 5.2).

## 4. Colour

### 4.1 Surfaces and ink

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#ffffff` | `#191919` | Page |
| `--side` | `#f7f7f5` | `#202020` | Sidebar |
| `--panel-2` | `#f7f7f5` | `#252525` | Quiet panels, tracks, neutral circles |
| `--line` | `#e9e9e7` | `#2f2f2f` | Hairlines between rows |
| `--line-strong` | `#d3d2ce` | `#454545` | Input borders, outlines, dividers that must be seen |
| `--hover` | `#f1f1ef` | `#2a2a2a` | Row and button hover |
| `--ink` | `#37352f` | `#ebebea` | Main text |
| `--ink-2` | `#787774` | `#9b9a97` | Secondary text |
| `--ink-3` | `#a5a39f` | `#6b6a67` | Hints, placeholders, disabled |

`--ink-3` is for hints and non-essential text only. Do not use it for anything a person must read to finish a task.

### 4.2 Money-area colours (one hue per area)

| Area | Token | Light | Dark | Lucide icon |
|---|---|---|---|---|
| Income | `--income` | `#1f9d7a` | `#00a888` | `wallet` or `banknote` |
| Expenses | `--expense` | `#e07a2f` | `#e76624` | `receipt` or `shopping-bag` |
| Savings | `--savings` | `#1f6fe0` | `#2b83f0` | `piggy-bank` |
| Investments | `--invest` | `#a03ab0` | `#b050c0` | `trending-up` |
| Summary | `--ink` | (ink) | (ink) | `layout-dashboard` |

Icon names are suggestions. The previews draw their own SVG icons in the same Lucide style, so pick the closest Lucide icon and keep it the same across sidebar, page icon and tiles.

Also: `--cash` `#b8841a` / `#d28e05` (cash on hand), `--neutral` `#8b8a86` / `#8a8987`.

Both sets passed the dataviz validator (lightness band, chroma, colour-blind separation of neighbouring hues, normal-vision separation, contrast on their surface). The first draft with a violet failed and was replaced. **Do not change a hue without re-running the validator**: `node scripts/validate_palette.js "<hex,hex,...>" --mode light|dark --surface <hex>` from the dataviz skill.

The same hue shows up in the sidebar icon, the page icon tile, tinted tiles, tags and chart marks. Someone should be able to look at a screen and know which area they are in from colour alone, and also from the label.

### 4.3 Page role

| Token | Meaning |
|---|---|
| `--role` | The current page's colour (Summary uses `--ink`) |
| `--role-ink` | Text on a `--role` background. Light: `#fff`. Dark: `#0f0f0f` (Summary dark: `#191919`) |

`--role` drives the primary button, focus rings, selected tab underline, input focus border and the page icon. A tag or tile for a different area sets its own `--h`.

### 4.4 Tints

Tinted tiles, tags and the page icon tile use `color-mix(in srgb, var(--h) var(--tint), var(--bg))` with a border of `color-mix(in srgb, var(--h) var(--tint-line), transparent)`.

| | `--tint` | `--tint-line` |
|---|---|---|
| Rich, light (default) | 20% | 40% |
| Rich, dark | 15% | 34% |
| Soft (not used, kept for reference) | 11% | 26% |

Text on a tint is always `--ink`, never the hue.

### 4.5 Status colours (reserved)

| Token | Light | Dark | Meaning |
|---|---|---|---|
| `--good` | `#1a7f4b` | `#3dbd7d` | On track, saved, paid, gains |
| `--warn` | `#a86a00` | `#e0a030` | Ahead of pace, old data, needs a look |
| `--bad` | `#c4372f` | `#ef6a62` | Over budget, errors, destructive actions, losses |

Rules:
- Status colours are **never** used as a series or category colour.
- A status is **always** icon plus word, never colour alone ("On track" with a check, "Over" with an alert icon).
- Negative money is not automatically red. Only losses on investments and over-budget amounts are. Expenses are normal ink.

### 4.6 Deduction greys

Payslip deductions (tax, CPP, EI and so on) are not a money area and not a status, so they are greys: `--ded1` `#9b9a96` / `#6f6e6b`, `--ded2` `#b6b5b1` / `#555452`, `--ded3` `#cfcecb` / `#403f3d`. The "unaccounted" part of a split is an **outlined** segment (1.5px `--ink-3` inset ring, transparent fill), not a hatch.

### 4.7 Categories: labels, not colours

Categories (groceries, rent, eating out and so on) are plain text labels in a neutral chip (`.cat`: `--panel-2` background, 4px radius, 12.5px, weight 500) with no coloured dot. A muted per-category palette failed the validator (chroma and separation), and the dataviz rule for a nominal-category bar chart is a single colour. In charts, categories are bars of the page colour, sorted by value, with the name as the axis label.

## 5. Typography

### 5.1 Scale

| Style | Size / line | Weight | Tracking | Where |
|---|---|---|---|---|
| Page title (h1) | 38 / 1.1 | 700 | −0.025em | One per page |
| Hero number (tile value) | 29 / 1.15 | 600 | −0.02em | Tiles, key numbers |
| Section heading (h2) | 18 / 1.5 | 600 | −0.01em | Block headings |
| Weekend card heading | 15 | 600 | 0 | |
| Body | 14 / 1.5 | 400 | 0 | Default (13.5 in compact density) |
| Plain-English sentence | 15 | 400 | 0 | "What this says" lines, max 80ch |
| Table and row text | 13.5 | 400 | 0 | |
| Secondary, label, caption | 12.5 to 13 | 500 for labels | 0 | Table headers, field labels, deltas |
| Big input | 26 | 600 | −0.02em | The amount field in forms |

Use `text-wrap: balance` on headings and `pretty` on body. Line length under 80 characters (`max-width: 62ch` on intro text).

### 5.2 Figures: tabular vs proportional

- **Tabular** (`font-variant-numeric: tabular-nums`) on table cells, table headers, chart axes and labels, tooltips, amounts in rows (`.amt`), the budget row numbers, form `output`. Digits must line up in columns.
- **Proportional, lining** on hero numbers, the plain sentence, streak numbers and the big input. Large tabular digits look gappy ("1" has a wide box).
- Never set tabular figures globally.

## 6. Space, shape, elevation

| Token | Value |
|---|---|
| Radius default `--r` | 6px (inputs, buttons, cards, tiles, tooltip) |
| Radius small `--rt` | 4px (chips, tags, small buttons, checkboxes) |
| Radius large | 8px (toast, menu, segmented control), 10px (dialog, page icon tile) |
| Row height `--row` | 38px comfortable, 32px compact |
| Block gap `--gap` | 40px comfortable, 28px compact |
| Block top padding `--padc` | 20px comfortable, 14px compact |
| Page padding | `34px clamp(20px, 4vw, 56px) 100px`, max width 1120px |
| Sidebar | 208px wide (changed from 232px, Dec 19, 2026). Collapses to a 60px icon rail with a button, always a rail below 980px |
| Field gap | 14px between rows, 16px between columns, 6px label to input |

Shadows are only for things that float. Cards, tiles and tables have **no** shadow, only a border.

| Element | Shadow |
|---|---|
| Segmented control active item | `0 1px 2px rgba(0,0,0,.14)` |
| Tooltip and popover, menu | `0 8px 24px rgba(15,15,15,.16)` |
| Side panel | `-12px 0 32px rgba(0,0,0,.12)` |
| Dialog | `0 20px 60px rgba(0,0,0,.25)`, scrim `rgba(0,0,0,.28)` |
| Input focus | `0 0 0 3px` of `--role` at 22% (plus the border turns `--role`) |

Layers: sticky bar 40, tooltip 60, toast 70, popover 80, side panel 70, scrim 60, dialog above scrim.

## 7. Number, date and currency formats

Use `Intl.NumberFormat` and `Intl.DateTimeFormat` with locale `en-CA`. Never hand-build strings (an earlier build showed "$2400" without the comma).

| Thing | Format | Example |
|---|---|---|
| CAD amount | `$` + thousands separators, 2 decimals in tables and forms, 0 decimals in hero numbers when over $1,000 | `$2,400.00`, `$18,078` |
| Foreign amount | Its own symbol, no CAD sign | `₹8,200`, `US$12,000` |
| Exchange rate | 4 decimals, "rate" prefix | `rate 0.0165` |
| Negative | A real minus sign `−` (U+2212), not a hyphen | `−$127.00` |
| Change | Signed: `+$1,638.00`, `−$127.00` | |
| Percent | 0 decimals, 1 only when under 10% | `62%`, `4.5%` |
| Date in lists | `Mon D` (this year), `Mon D, YYYY` (other years) | `Dec 14` |
| Pace | "day 12 of 31" | |

Currencies: CAD, USD, INR. Amounts are stored in the original currency with the rate used at entry, so both can be shown.

## 8. Showing money in more than one currency

| Page type | Shows | Hover or focus |
|---|---|---|
| **Expenses, Income** (money already spent or received) | **CAD at entry** as the figure. For a foreign entry, a grey second line with the original amount and the rate: `₹8,200 · rate 0.0165` | Dotted underline. Hover or focus shows original, rate, CAD at entry and CAD today |
| **Savings, Investments** (money we still hold, and later Net worth and Goals) | Three columns: **Put in** (CAD at entry), **Today in CAD** (on by default) and **Change** | Hover on Change splits it into growth of the holding and exchange rate |

- On Expenses and Income, a "Today in CAD" column exists but is **off by default** (a checkbox: "Show Today in CAD").
- Totals and charts use CAD at entry for flows and CAD today for balances.
- The currency picker is on **every** form (Add expense, Add income, Add holding).
- A non-CAD form shows an exchange-rate field (prefilled with the latest saved rate, editable) and a live "= $xx.xx CAD" output.
- **Old rate:** if today's rate is more than a day old, show a small amber dot next to the row and say how old in the popover. Offline, use the last saved rate and mark it the same way. Section 12.7 has the banner for it.

## 9. People

- People are **icons, not colours**: **Doda 🐣** (Rahul), **Koki 🦋** (his wife), **Shared** (a small grey two-people line icon). Order: Doda, Koki, Shared.
- Show them in a neutral 22px circle (`.av`: `--panel-2` fill, `--line` border, 13px glyph, 7px gap to the label).
- In charts, people are never separate colours. Grouped bars keep the page colour and put the icon as a label at the start of each bar. Shared spending sits in its own row, not stacked on a person.
- The names and icons come from Settings, People (editable). Never hard-code "Doda" or "Koki" in code. Read them from settings.
- Colours for people were considered and dropped. Only about eight hues stay distinguishable, four are already used by money areas and three by status.

## 10. Layout patterns

### 10.1 App shell

- Left sidebar, grouped: Summary, then the four money areas (each with its hue on the icon), then a "Later" group (Goals, Net worth, Taxes) shown dimmed and not clickable until built. At the bottom: **Settings**, then the **Back up now** button.
- The backup button has states: idle ("Back up now"), working (spinner), done ("Backed up 2 min ago"), failed (button turns to the error style and a banner explains). See `components.html` section 5.
- Skip link first in the tab order.

### 10.2 Page structure

Every page, top to bottom:

1. Breadcrumb in `--ink-3` (13px)
2. Title row: page icon tile (46px, tinted) + h1
3. One plain sentence under the title (62ch max)
4. **Key numbers strip** (3 or 4 tinted tiles, each a link to the detail)
5. "What this says" sentence (computed, plain English)
6. **Tabs: Log and Analyze** (underline tabs, selected underline `--role`)
7. Blocks separated by a hairline top border and `--gap`

### 10.3 Log and Analyze tabs

- Decision: **tabs**, not two screens. The page opens on **Analyze**. `L` and `A` switch tabs (shown in a tooltip and the shortcuts help). A slim row of key numbers stays above the tabs and updates the moment an entry is saved.
- **Log** has the add form and the list. **Analyze** has the charts, budget rows and breakdowns.
- Entry editing uses the **side panel** (440px, from the right), only for editing one entry. Adding stays inline in Log.
- Tabs are real `role="tablist"` with arrow-key movement.

### 10.4 Settings

- Page at the bottom of the sidebar. A list of sections on the left: People, Appearance, Currencies and rates, Data and backup built so far. Others (budgets, categories, weekend checklist, about) are placeholders for the pages that need them.
- Changes **save as you make them**. There is no Save button. Show a toast "Saved" with **Undo** each time.

### 10.5 Weekend card (Summary only)

A short checklist computed from the data, with no manual checkboxes: "Log this week's income", "Check last week's expenses" and so on, each with a "Go" button that opens the right tab. Done items show a check and the word "Done". Under it, the **weeks logged** strip: one square per week (max 20px, 26 columns), filled for a logged week, partly filled for a partial week, dashed outline for a missed week, double-weight outline for this week. The strip is a habit mirror, so it never scolds.

## 11. Charts (Apache ECharts)

Build **one shared theme** (`wani-light`, `wani-dark`) registered once. No per-chart colours except the page role and, for multi-series money charts, the area hues.

### 11.1 Rules (from the dataviz checks)

- Single-colour bars for a nominal category (page colour). Sort by value.
- Bars are thin (max 22px), with **4px rounded data ends** only on the end, a **2px surface gap** between neighbouring bars or stacked segments, anchored to the baseline.
- Lines: 2px, round joins. A 4px dot with a 2px surface ring only at the last point. Label the **end of each line** directly. No legend when there is one series or when end labels show every series.
- Never a dual axis. Two measures of different scale are two charts.
- A legend only when there are two or more series that aren't end-labelled.
- Grid: **solid** hairlines in `--line`, horizontal only, no vertical grid, no box.
- Axis text: 11.5px, `--ink-2`, tabular. Axis lines hidden except the baseline (`--line-strong`).
- No default textures. A **colour-blind pattern option** (Settings, Appearance) adds directional hatching to fills for those who need it.
- Data labels: selective (last point, max, a few key bars). Never a number on every point.
- Donut only for parts of a whole with five or fewer slices. Otherwise a sorted bar.
- Waterfall, treemap, calendar heatmap and drill-down use the same theme. Waterfall steps use `--ded*` greys for deductions, area colour for the total. Heatmap is one hue from light to dark (sequential), never a rainbow. Treemap cells use the page colour with tint steps, labelled inline.
- Colour follows the entity, not its rank. A filter must not recolour the series that remain.

### 11.2 Tooltip, hover and focus

- Tooltip uses the `.tip` style: `--bg`, 1px `--line-strong`, radius 6px, 8px 11px padding, 12.5px, min width 150px, the shadow in section 6. Rows are label left, tabular value right (weight 600). A coloured 8px square before a series name.
- Every mark can be reached by keyboard (`tabindex="0"` on each group) and shows the same tooltip on focus. Each group has a `role="img"` and an `aria-label` that reads the values.
- Hit areas are larger than the mark (full band width).
- Crosshair on line charts: dashed `--ink-3`, 3 3.

### 11.3 View as table

Every chart has a small underlined "View as table" button under it that swaps the chart for a table of the same data (`.astable`). This is the accessible alternative and also how you check an exact number. Keep it on every chart.

### 11.4 Where every dollar went

A single segmented bar (40px, 2px gaps, 6px outer radius, `overflow:hidden`) with a grouped label above ("Tax and deductions", "What we had to use"), made of income to deductions to spending to saved to **unaccounted**. Below it, a legend row with amount and share. Hovering one segment dims the others to 50%.

## 12. Components and states

All are shown working in the components artifact. Common rule: **every interactive element has default, hover, focus-visible, active, disabled and (where it applies) loading and error states.**

### 12.1 Buttons

| Type | Look |
|---|---|
| Primary | `--role` fill, `--role-ink` text, weight 600, padding 8px 16px, radius 6px |
| Ghost | Transparent, 1px `--line-strong`, `--ink` text |
| Danger | `--bad` fill (white text light, `#111` dark). Only for confirming a delete |
| Small | Padding 3px 10px, 12.5px |

Hover: `brightness(1.08)` (ghost: `--hover` background). Active: `brightness(.92)` and 1px down. Disabled: 45% opacity, `not-allowed`. Loading: a 14px spinner replaces the label, width stays fixed, and the button is disabled. Focus: 2px outline in `--role`, 2px offset.

### 12.2 Fields

Border `--line-strong`, radius 6px, padding 8px 11px. Focus: border `--role` plus the 3px glow. Label above (13px, weight 500, `--ink-2`). Error: border `--bad` and an `aria-invalid="true"`, with a message under the field in `--bad` 12.5px, weight 500 ("Enter an amount greater than 0"). Disabled: 45% opacity. Helper text in `--ink-3`.
Validation runs on blur and on submit, never on every keystroke. **A form stays open after saving** so several entries can be added in a row. Focus goes back to the first field.

### 12.3 Tabs, chips, segmented control

- Underline tabs: 22px gap, 8px vertical padding, selected has a 2px `--role` underline and `--ink` text.
- Chips: 1px `--line` border, 4px radius, 13px. Pressed: `--ink` fill with `--bg` text.
- Segmented control (theme, density): `--panel-2` track, 8px radius, active item `--bg` with the small shadow.

### 12.4 Tables and lists

Row height `--row`, 1px `--line` bottom border, header 12.5px `--ink-3` weight 500. Right-align numbers. Hover tints the row `--hover`. Row actions (Confirm, Delete, `…` menu) appear on hover or focus and are always visible on touch. A pending (unconfirmed) row has a 6% tint of `--role`. Long-list behaviours (search, sort, bulk select) are for the page threads, but they must use these row styles.

### 12.5 Menu, dialog, side panel, toast

| Component | Rules |
|---|---|
| Row menu (`…`) | 200px, radius 8px, 4px padding, menu shadow, arrow keys, Esc closes, delete is last and in `--bad` |
| Delete | **No confirm dialog for a single entry.** Delete immediately and show the toast "Deleted · Undo" for about 6 seconds (the preview does not time it, so this is a proposal). Use a **dialog** only for deleting many items or a whole area, and the dialog names what goes ("Delete 12 expenses from November? This can't be undone.") |
| Dialog | Native `<dialog>`, 440px max, radius 10px, 22px padding, focus moves in and returns, Esc closes, primary action on the right |
| Side panel | 440px from the right, scrim, `transform` slide 220ms, focus trap, Esc closes, header with title and a close button |
| Toast | Bottom centre, `--ink` background and `--bg` text, radius 8px, 9px 16px, rises 20px with a fade in 200ms. Verb matches the button ("Saved", "Deleted"). Always has Undo when the action can be undone. Pauses its timer on hover and focus |

### 12.6 Empty, loading, error

- **Empty:** dashed 1px `--line-strong` box, radius 6px, 26px padding, centred. A bold line saying what will appear here, a normal line saying how to start, and one primary button. Example: "No expenses logged this week. Add the first one to see your spending." No sad faces.
- **Loading:** skeleton blocks that match the final layout (`.sk`, 6px radius, a 1.4s shimmer). Never a lone spinner for page content. A spinner is only for a button or a save.
- **Error:** an inline banner for the problem area, not a modal. It says what happened, what it means, and the fix, and has the button that fixes it. Example: "Couldn't read expenses.csv. The file may be open in another program. Close it, then try again." Never "Something went wrong".

### 12.7 Banners and warnings

Banner: 1px border of the status colour at 40%, 8% tint, a 18px status icon, text in `--ink`, radius 6px. Used for: file error (`--bad`), backup failed (`--bad`), older exchange rate (`--warn`), offline using saved rates (`--warn`).

## 13. Motion

- Motion is for showing what changed, not decoration. No scroll-triggered fade-ins, no card hover lifts.
- Timings: hover 80 to 120ms (`opacity`, `transform`), toast 200ms, side panel 220ms with `cubic-bezier(.2,.8,.2,1)`, scrim 180ms. Under 300ms always.
- Only animate `transform` and `opacity`.
- **Count-up** on tile hero numbers (proposed, not in the previews): once per page load, about 600ms, ease-out, only when the value changed since the last visit. Skipped under reduced motion.
- Tile hover shows a "›" that slides 4px in (120ms).
- `prefers-reduced-motion: reduce`: all transitions off, skeleton shimmer off, count-up off, the side panel appears without a slide.
- Use Motion (the library) only for the panel, dialog and toast enter/exit and the tab underline. CSS handles the rest.

## 14. Accessibility and writing

### 14.1 Accessibility

- Keyboard: every action reachable. Visible focus ring everywhere (2px `--role`, 2px offset). Esc closes any layer. Shortcuts built in the previews: `L` and `A` (tabs). `N` (new entry) and `?` (shortcut help) are proposed. Shortcuts are off while typing in a field and while a panel is open.
- Contrast: body text meets 4.5:1 in both themes. `--ink-3` is only for non-essential text. Status colours always have an icon and a word.
- Charts: keyboard focus, aria-labels and a table view (section 11).
- Touch targets at least 32px (44px on touch devices).
- Forms: real `<label>`, `autocomplete="off"` on amount and rate fields, `inputmode="decimal"` on number fields, errors tied with `aria-describedby`.
- `color-scheme` is set for both themes so native controls match. `touch-action: manipulation` on buttons.
- Zoom to 200% without breaking. Below 980px the sidebar becomes an icon rail.

### 14.2 Writing

- Sentence case for everything (titles, buttons, labels).
- Name things as people say them: "money in", "spending", "put in", not "inflow" or "contributions".
- Buttons say the exact action: "Add expense", "Save changes", "Back up now". The toast repeats the verb: "Expense added".
- Dates, amounts and names are specific ("Deleted Farmers market, $86.40").
- Errors: what happened, why if known, how to fix it. No apologies, no blame.
- Empty states: what appears here, and the one thing to do.
- Warnings are calm. Over budget says "$120 over" and not "Warning!".
- Budget status words: fixed costs show **Paid** or **Due**, no pace marker. Variable rows show a pace marker (for example day 12 of 31) with **On track**, **Ahead of pace** (85% or more spent, or more than 20 points ahead of the pace) or **Over**.

## 15. Open items and what is deliberately not decided

| Item | Owner or status |
|---|---|
| Logo | **Decided (Dec 16, 2026): the "habit grid".** A 3×3 grid of rounded cells whose filled cells rise like a bar chart, in the income, savings and investments colours, with "Wani" in Inter 650 converted to outlines. Files are in `logos/export/` (light) and `logos/export/dark/`: `icon.svg` plus PNGs at 16 to 2048px for the favicon, app icon and the 22px sidebar mark, and `logo.svg` for the full lockup. Preview: `logos/preview.html`. This replaces the four options at the bottom of the components artifact |
| Colours for the "Later" areas (Goals, Net worth, Taxes) | Not decided. Do not assign them. Use `--ink` until they are designed |
| Full paycheque form (payslip lines, deductions) | Income page thread |
| Other log forms (savings contribution, holding, transfer) | Their page threads, using section 12.2 |
| Long-list tables (search, sort, bulk select, pagination) | Page threads, using section 12.4 |
| First-run setup (people names, currencies, folder for the CSV files, first backup) | Needs its own flow, not yet owned |
| "Week closed" moment (what the app shows when the weekend list is complete) | Summary thread |
| Remaining Settings sections (budgets, categories, weekend checklist, about) | Page threads add theirs in the Settings pattern (section 10.4) |
| Per-page chart choices | Page threads choose from section 11 and add a "View as table" |
| Mobile layout | Not designed. Desktop and tablet only for v1 |

## 16. Changes to the requirements made during the style stage

- "Today in CAD" and the extra currency view apply to Savings and Investments (and later Net worth and Goals). Expenses and Income show original, CAD at entry and rate only. The coordinator has already updated `High level Idea.md`.
- Log and Analyze are tabs, with a Settings page added at the bottom of the sidebar.
- Categories and people have no colours.

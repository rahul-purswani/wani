#projects #wani

# Data model (draft)

Part of [[High level Idea]]. This is where the exact structure of the files is decided. Everything below is a first draft moved over from the Income page, to accept, change or drop.

## Income (`income_me.csv`, `income_wife.csv`)
- **One row per line item.** A paycheque is several rows that share one `paycheque_id`.
    - `row_id`: unique id of this row.
    - `paycheque_id`: the same on every row of one paycheque. Blank for other income.
    - `row_type`: `earning`, `deduction`, `net_pay`, `ytd` (optional pay-stub totals), or `other_income`.
    - `date`: pay date, or the date of the other income.
    - `period_start`, `period_end`: the pay period (paycheque rows only).
    - `employer_or_source`: the employer for a paycheque, or the source for other income.
    - `category`: the earning category (regular, bonus), the deduction label (CPP, EI), or the other-income type.
    - `group`: the deduction group (Income Tax, CPP, EI, Benefits, Pension, Other).
    - `amount`: the amount in dollars with two decimals.
    - `account`: the account the pay landed in (optional, on the `net_pay` row).
    - `note`, `created_at`, `updated_at`, `deleted`.
- **How it fits together**
    - Gross pay is the sum of the `earning` rows of a paycheque, and deductions are the `deduction` rows. The `net_pay` row is what was received, and the app checks that they add up.
    - Editing or deleting a paycheque changes all of its rows together. Deleting sets `deleted` and keeps the rows.
- **Not in these CSVs:** the paycheque template, pay schedule, deduction groups, earning categories and CPP/EI yearly maximums are settings, stored in a readable JSON file.
- **Trade-off:** one file per person is simple to open and filter in a spreadsheet, but its rows are of different types, so you filter by `row_type` to see only paycheques or only other income.

## Budget (`budget.csv`)
- **One row per month and category.**
    - `row_id`, `month` (for example 2026-12), `category`, `kind` (expense, savings or investment), `budget_amount`, `note`, `created_at`, `updated_at`.

## Expenses (`expenses.csv`, `planned_expenses.csv`)
- **`expenses.csv`:** one shared file for both of us. One row per expense or refund, with date, amount, merchant, category, subcategory, who (me, wife or shared), account or card, status (pending or confirmed), `plan_id` (links to a planned expense), `fixed_rule_id` (which fixed rule created it), note, and the usual id, timestamp and deleted columns.
- **`planned_expenses.csv`:** one row per plan, with name, estimated amount, target date, category, subcategory, status (planned, done or cancelled), optional monthly set-aside, and note.
- **Settings JSON:** fixed-expense rules, category and subcategory lists, accounts and cards.

## Open questions
- Amounts as dollars with two decimals (easy to read in a spreadsheet; the app converts them to whole cents internally) or as whole cents? I recommend dollars with two decimals.
- Settings in one JSON file, or one file per kind of setting?

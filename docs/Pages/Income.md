#projects #wani 

### Purpose
Log what each of us earns and what comes off each paycheque, then show where the money goes: tax and deductions, expenses, savings, investments. The monthly budget is also set on this page.

### Log
Decided: recurring paycheque template, and the gross-minus-deductions check with optional pay-stub year-to-date totals.
- **Logging a paycheque**
    - **Header:** person, employer, pay date, pay period start and end.
    - **Earnings:** gross pay is entered as one or more lines, each with a category (for example regular pay, overtime, bonus, vacation pay). Gross is the sum of the lines. A single regular-pay line is fine. Earning categories are configurable, with a few defaults.
    - **Deductions:** a list of lines, each with a label and an amount. Typical lines: federal income tax, provincial income tax, CPP, EI, health or dental premiums, pension or RPP, union dues, other. Labels are ours to add, and each belongs to a group so the analytics can total them. Groups are configurable. The defaults are Income Tax, CPP, EI, Benefits (health insurance and similar), Pension, and Other.
    - **Net pay:** the amount that reached the bank. Optionally, the account it landed in.
    - **Check:** gross minus the deductions must equal net pay. If it doesn't, the form shows the difference and blocks the save until the numbers are fixed.
    - **Optional year-to-date totals** from the stub (gross, income tax, CPP, EI). They aren't used for the analytics. They exist so the app can compare our logged totals against the stub and flag a missed paycheque or typo.
- **Recurring paycheque template**
    - One template per person, holding employer, usual gross, and usual deduction lines.
    - The app is not running all the time, so it does not wait for the pay date. When we open it, it shows a pending paycheque, prefilled from the template, for every pay date since it was last opened. We confirm or edit each one at the weekend session. Nothing is saved without our confirmation.
    - Pay schedule on the template: weekly, every two weeks, twice a month, monthly, or other, so pending paycheques appear on the right dates. Each person has their own schedule.
    - When we edit a pending paycheque, we can offer to update the template for next time. Pay raises and changed deductions then flow into later paycheques.
    - Pending paycheques that are still unconfirmed are listed in the weekend check-in.
- **Other income**
    - Separate entries for bonus (paid outside regular pay), side income, interest, tax refund, government benefits and other.
    - Each has a date, amount, person, type, source (who paid it, for example the client, bank or government body) and a note.
    - A bonus that comes through a paycheque goes on that paycheque as a gross pay line, not as a separate entry.
    - Dividends and interest from investments come from the Investments page, not typed again here, and they count as income.
    - If a dividend or interest payment is reinvested, it also counts as invested, and is shown separately from the money we invest from our pay.
- **Validation**
    - Blocks the save:
        - Gross minus deductions does not equal net pay.
        - Amounts must be above zero for paycheques (gross and net pay) and for other income.
        - Required fields are missing: person, pay date, gross, net pay, and for every deduction a label, group and amount (a deduction can be zero, since CPP and EI stop at their yearly maximum).
        - The pay period end is before its start, or the pay date is before the period start.
        - Other income is missing its date, person, type or source.
        - A paycheque already exists for the same person, pay date and gross (asks to confirm).
    - Warns but allows the save:
        - The pay date is far in the future or more than about a year in the past (catches wrong-year typos).
        - Net pay differs a lot from that person's last paycheque (catches a misplaced decimal).
        - A common deduction is missing, such as CPP or EI, unless the yearly maximum was already reached.
        - Year-to-date totals are lower than on the previous stub, or don't equal the previous total plus this paycheque.
        - The pay date doesn't fit the person's pay schedule.
        - A deduction is unusually large compared with that person's usual amounts.
        - An other-income entry looks like a duplicate.
- **Editing and mistakes**
    - A paycheque can be edited or deleted.
    - Deleting hides it instead of erasing it, so a mistake can be undone.
    - A paycheque and its deductions are always changed together.
- Decisions
	- Pay schedule is per person and can be any frequency.
	- Gross pay lines have configurable categories.
	- The account the pay landed in is optional.
	- No employer-paid extras (benefits value, pension match).
	- Deduction groups are configurable, with defaults (Income Tax, CPP, EI, Benefits, Pension, Other).
	- The save is blocked if gross minus deductions does not equal net.

### Analyze
Ranges: last 2 weeks, month, 6 months, this financial year, last year (and the standard ranges from the main doc). All views can be filtered by person (me, wife, both).
- **Where gross pay goes**
    - Share of gross pay that went to each deduction group (Income Tax, CPP, EI, Benefits, Pension, Other) and what was left as take-home.
    - Effective deduction rate (total deductions divided by gross) and take-home rate, and how they change over time.
    - CPP and EI stop at their yearly maximum, so the take-home rate rises later in the year. The charts should explain this and not look like a pay change.
- **Where net pay goes**
    - Share of net pay that went to expenses, savings, investments, and what is unaccounted for.
    - The unaccounted amount is shown clearly, so it prompts a check for missing entries.
    - A waterfall chart from gross pay, through deductions, to net pay, then to expenses, savings and investments.
- **Income overview**
    - Total income for the range, by person, by source and by category (regular pay, bonus, other income).
    - Income trend over time, with a comparison to the previous period of the same length.
    - Income so far this financial year.
- **Projections**
    - Year-end estimate: expected total gross pay, deductions and net pay for the financial year, using the paycheques logged so far plus the recurring template for the rest of the year.
    - Take-home changes: when CPP and EI will reach their yearly maximum and stop, and roughly when take-home pay rises as a result. The yearly maximums are editable settings, since they change each year.
    - Changing the template: edit a person's template (a raise, a new deduction, a change in pay schedule) and see how it changes the year-end estimate and net pay per paycheque. This is a preview only. The template changes only if we choose to save it.
- **Checks on the data**
    - Logged year-to-date totals compared with the pay stub year-to-date numbers, with a flag if they differ.
    - A list of expected paycheques that were never logged.

### Budget (set on this page)
- **Setting the budget**
    - One budget per month, set per expense category.
    - Savings and investments can also get a monthly target.
    - Last month's budget can be copied forward and then adjusted.
    - Expected income for the month (from the pay schedules) is shown next to the budget, so we see how much is planned against what we expect to earn.
- **Tracking against it**
    - Tracking, not strict budgeting: not every dollar has to be assigned.
    - Actual spending (from Expenses) is compared with the budget for each category.
    - Each category shows a status: on track, close to the limit, or over. The app warns when a category is close or over, but never blocks anything.
    - Money not yet assigned to any category is shown, for information only.

## Data
- One income CSV per person. Each holds that person's paycheques (with their earnings and deductions) and other income.
- One shared `budget.csv`.
- Settings such as the paycheque template, pay schedule and CPP/EI yearly maximums are kept in a readable JSON file.
- The exact structure is discussed in the Data Model doc: [[Data Model]].

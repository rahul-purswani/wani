#projects #wani

### Purpose
The core of the weekend habit. We sit down together, log what we spent, and see where the money went and where it is heading.

### Log
- **Logging an expense**
    - Each expense has a date, amount, merchant (where we spent the money), category, subcategory, who spent it (me, wife, shared) and an optional note.
    - The account or credit card it was paid from (optional). The list of accounts and credit cards is configurable.
    - Refunds are logged as their own entry type, linked to a category, and reduce spending in that category.
    - One receipt can be split across several categories.
    - Paying a credit card bill or moving money between our own accounts is not an expense.
- **Categories and subcategories**
    - Category is the broad type of spending. We start with Needs, Essentials and Wants.
    - Subcategory is the specific item within it. We start with Grocery, Rent, Utilities, Car insurance, Eating out, Gas, Shopping, Gifts, and Loan.
    - Category and subcategory are independent of each other. We pick one of each, and neither limits the other. Both lists are configurable, with the starting defaults.
    - The budget and the analytics work at both levels.
- **Fixed expenses**
    - Rent, subscriptions, insurance and similar items repeat on a schedule: weekly, monthly, on a set date, or other.
    - Each has a name, amount, category, subcategory, who pays, and a start date and optional end date.
    - The app is not running all the time, so it does not wait for the due date. When we open it, it creates a pending entry for every due date since it was last opened, however many weeks that covers. Each pending entry has the usual amount filled in. At the weekend session we review each one, change the amount if it differed (for example a higher bill), and confirm it. It only counts in the totals once confirmed.
    - The point is that fixed expenses still pass in front of us each week, so nothing gets added silently and a changed or cancelled bill is noticed.
    - Pending entries that are still unconfirmed are listed in the weekend check-in.
- **Planned expenses**
    - Big upcoming spending such as a vacation, a car or Black Friday shopping.
    - A planned expense is a plan, not an expense. It never counts in actual spending and is not created as a pending entry.
    - Each has a name, estimated amount, target date, category and subcategory.
    - It shows in the projections in the month of its target date.
    - When the real spending happens, we log normal expenses and link them to the plan, so we can compare the estimate with the actual cost. Several expenses can link to one plan (for example flights, hotel and food for a vacation).
    - A plan has a status: planned, done or cancelled.
    - When the target date passes and the plan is still marked planned, the weekend check-in asks whether it happened, moved to a new date, or was cancelled.
    - An optional "set aside per month" amount, so the plan is spread over the months before the target date.
- **Validation**
    - Blocks the save:
        - Amount must be above zero.
        - Date, amount, category, subcategory and who spent it are required.
        - A fixed expense or plan is missing its name, amount or schedule/date.
    - Warns but allows the save:
        - The date is far in the future or more than about a year in the past.
        - An amount is unusually large for its category.
        - A possible duplicate (same date, amount and category).
- **Editing and mistakes**
    - An expense can be edited or deleted.
    - Deleting hides it instead of erasing it, so a mistake can be undone.

### Analyze
Ranges: last week, 2 weeks, month, 3 months, 6 months, this financial year, last year (and the standard ranges from the main doc). All views can be filtered by person (me, wife, shared).
- **Where the money goes**
    - Spending by category and by subcategory for each range, and by person.
    - Spending by account or card.
    - Fixed versus variable spending.
    - Top merchants, so we can see where the money went.
- **Basic living cost**
    - The total we spend on the essentials each month, shown for each range (last month, 3 months, 6 months, this financial year, last year) as a total and as an average per month.
    - It covers the subcategories we mark as basic living cost. We start with Rent, Grocery, Car insurance, Loan, Utilities and Gas. The list is configurable, and a subcategory is marked as basic living cost in the category settings.
    - Shown as a breakdown by subcategory, with a trend over time and a comparison with the previous period.
    - It also shows what share of our net income the basic living cost takes.
    - The emergency fund on the Savings page can use this figure.
- **Over time**
    - Spending trend over time, with a comparison to the previous period of the same length.
    - "What changed most compared with last period", listing the categories and subcategories that went up or down the most.
    - Weekly view, to match the weekend habit: how this week compares with our usual week.
- **Against the budget**
    - Budget versus actual for each category and subcategory, using the monthly budget set on the Income page.
    - Status per category: on track, close to the limit, or over.
    - Pace check: how much of the month's budget is used compared with how much of the month has passed.
- **Projections**
    - Projected expenses for the coming months: fixed expenses plus planned expenses, shown month by month.
    - Projected expenses next to expected income (from Income), so we can see the months that look tight.
    - Planned expenses show estimate versus actual once the spending happens.
- **Visualizations**
    - Interactive and appealing, as the main doc asks. Clicking a chart segment drills down to the entries behind it.
    - Chart types:
        - Category breakdown as a donut or treemap, with category and subcategory levels.
        - Stacked bars by month, with a segment per category.
        - Line chart of the trend, with a moving average.
        - Horizontal bars for top merchants and for who spent what.
        - Progress bars for budget versus actual.
        - Calendar heatmap showing spending by day.
        - Timeline of upcoming fixed and planned expenses.

### Data
- Expenses and planned expenses are kept in CSV files.
- Fixed-expense rules are settings, kept in the readable settings JSON file together with the category lists and the paycheque template.
- The exact structure is discussed in the Data Model doc: [[Data Model]].
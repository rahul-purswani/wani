#projects

I want to build an app for me and my wife where we can track our finances. I want to track all of it - Income, expenditure, savings, investments, net worth, goals, and eventually taxes. The goal of the app in not to just cut our work and have a ready dashboard to look at, its more of a habit building app where every weekend we log our expenses manually so we are aware of what we are doing and where we stand.

## Decisions so far
- One machine, runs locally, used by both of us together at the weekend session.
- Canada. Province not fixed yet, so nothing is tied to one province.
- Financial year = calendar year unless we change it.
- The app is not running all the time.
- Currencies: CAD, USD and INR. Any amount can be in any of them, and every amount is shown in its original currency and in CAD at the time of the entry. CAD today is shown for money we still hold (Savings and Investments, later Net Worth and Goals). For Expenses and Income it appears only in the hover detail.

## Pages for v1 (high level)
Each page has two parts: **Log** (we enter data at the weekend session) and **Analyze** (charts and totals). Analysis uses the same ranges everywhere: last week, 2 weeks, month, 3 months, 6 months, this financial year, last year. Everything can be filtered by person (me, wife, shared).

**Summary** - A read-only rollup of all other pages: income, expenses, savings, investments, savings rate, upcoming planned expenses, budget status, and a short "what is missing this week" prompt.

**Income** - Log each paycheque for each of us, with its deductions (tax, CPP, EI, health insurance, etc.) entered together as part of that paycheque. Also log other income. Analyze where the paycheque goes: tax and deductions, expenses, savings, investments. The monthly budget is set here too.

**Expenses** - Log what we spent each weekend: amount, category, who spent it. Fixed expenses are added automatically on their schedule, and we confirm them. Planned big expenses (vacation, car, Black Friday) are tracked ahead of time. Analyze spending by category and period with interactive charts, and compare against the budget.

**Investments** - Log deposits, stock buys and sells, and details such as start date, maturity date and expected return. Analyze value, contributions versus gains, return, and allocation.

**Savings** - Log money set aside and savings balances. Analyze savings rate and how savings grow over time.

## Pages for v2 (later)
**Taxes** - Keep track of tax-related income, deductions and documents, and estimate what we owe or get back each year.

**Net Worth** - Balances per account, assets minus debts, and the trend. It will also feed the Summary page.

**Goals** - A target, a date and progress for each goal, linked to Savings. It will also feed the Summary page.

## Non-functional requirements
1. All data is stored in CSVs (readable JSON where it fits), so we can leave the app and keep tracking in spreadsheets.
2. All data lives in one folder, with a one-click backup to the connected hard disk.
3. Visualizations should be appealing and interactive.
4. The app should use very little memory and storage.
5. Charts and totals are always calculated from the files, never stored separately.
6. Every record has a unique id, so related records (a paycheque and its deductions) stay linked and can be edited safely.
7. Money moved between our own accounts is not counted as income or expense.
8. Every record has a currency. When we log an entry in a foreign currency, we enter the exchange rate to CAD by hand, so it matches the rate we actually got. Today's value in CAD uses a rate that the app fetches automatically when it is open and online. The latest fetched rates are saved, so offline the app uses the last saved rate and marks it as older.
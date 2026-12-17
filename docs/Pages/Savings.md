#projects #wani

### Purpose
Show where our money sits and how it is split between cash, savings and investments. This page covers every account we hold, including the registered ones (TFSA, FHSA, RRSP). It also tells the Income page how much of our pay went into savings.

### Log
- **Accounts**
    - Each account has a name, type, institution, owner (me, wife, joint), currency, and optionally an interest rate.
    - Account types: checking, regular savings, high yield savings, TFSA, FHSA, RRSP, and other. The list of types is configurable.
    - TFSA, FHSA and RRSP accounts can hold cash and investments. The same accounts are used on the Investments page, so each account is set up once.
- **Balances**
    - At the weekend we enter the current balance of each account, and the history of balances is kept.
    - For an account that holds investments, the invested part comes from the Investments page, and only the cash part is entered here.
    - We compare the balance we enter with what the app expected from the deposits, withdrawals and interest logged, and any difference is shown, so a missed entry is noticed.
- **Money in and out**
    - Deposits, withdrawals and transfers between our accounts. A transfer is not income or expense.
    - Money moved from a bank account into an investment account counts as invested.
    - Interest paid on an account is logged, counts as income, and appears on the Income page.
- **CPP and EI**
    - These are not accounts we can deposit into or withdraw from. They are paid through the deductions on each paycheque.
    - They are not counted in our savings or net worth, and are shown for information only: the CPP and EI paid so far this year and in total, taken from the paycheque deductions.
    - An optional field to enter the estimated CPP pension we are entitled to, from our Service Canada statement, to keep with the other retirement figures.
- **Validation**
    - Blocks the save: balance, deposit and withdrawal amounts must be above zero (a balance can be zero), and the account, date and amount are required.
    - Warns but allows the save: a balance very different from the previous one without a matching deposit or withdrawal, and a balance not updated for several weeks.
- **Editing and mistakes**
    - Entries can be edited or deleted.
    - Deleting hides the entry instead of erasing it, so a mistake can be undone.

### Analyze
Ranges: the standard ranges from the main doc. All views can be filtered by person and by account.
- **Where our money is**
    - Total across all accounts, split into: cash (checking), savings (regular and high yield), registered accounts, and invested.
    - Within TFSA, FHSA and RRSP, the part held as cash counts as savings and the part held in investments counts as invested.
    - Savings versus invested, as amounts and as percentages, now and over time.
    - By account, by person, and by currency, with each amount in original currency, in CAD at the time, and in CAD now.
- **How it grows**
    - Balance over time for each account and in total.
    - Money added versus growth, so we can see how much came from us and how much from interest.
    - Interest earned by account over each range, and the rate each account pays.
- **Savings rate**
    - How much of our net pay went into savings over each range, shown on the Income page too.
    - Planned versus actual: how much the budget set aside for savings against what was actually saved.
- **Safety**
    - Emergency fund: the cash and savings we could reach quickly, measured in months of our average spending.
    - The same figure using only the accounts we mark as emergency money.
- **Visualizations**
    - Interactive, with drill-down to the entries behind a chart, as elsewhere.
    - Donut of where our money is, stacked area of balances over time, and bars for interest by account.

### Data
- Accounts, balances, and money in and out are saved in CSV files.
- The exact structure is discussed in the Data Model doc: [[Data Model]].

#projects #wani
### Purpose
Record what we invest in and show how it is doing: stocks we buy and sell, fixed-term investments, and other investments. This page also tells the Income page how much of our pay went into investing.

### Log
- **Stock trades**
    - Each buy and sell is its own entry: date, ticker, quantity, price per share, fees, account, currency, and who owns it (me, wife).
    - Holdings, average cost and gains are calculated from the trades, not typed in.
    - Dividends (with any tax withheld), stock splits, and shares moved between accounts are also logged as entries.
    - Dividends and interest (including fixed-term payouts) count as income and appear on the Income page.
    - Each dividend or interest payment is marked as either paid out to us or reinvested. A reinvested one counts as an investment as well, and it becomes a purchase in the same account (for a stock, a buy of shares).
    - Each entry is in its own currency (USD, CAD or INR) and also records the exchange rate to CAD on that date, entered by hand, so the CAD amount at the time of investment is known.
    - Funds and ETFs are logged the same way as stocks.
- **Fixed-term investments** (GICs, bonds and similar)
    - Name, amount, start date, maturity date, interest rate, and when we get the money back.
    - A payout schedule for the money we receive: monthly, every three months, every six months, yearly, only at maturity, or other. Each payout can be interest only, or interest and part of the amount.
    - Each scheduled payout creates a pending entry, the same way fixed expenses do. When we open the app it creates one for every payout date since it was last opened, we check the amount actually received and confirm it, and it counts as received only once confirmed.
    - The expected payout amount is calculated from the amount, rate and schedule, and can be changed when confirming.
    - When one matures, we log what we received and where it went.
- **Other investments**
    - Anything not traded by share, for example a fund or pension balance.
    - We update its value at the weekend, and the history of values is kept.
- **Accounts**
    - Each investment sits in an account, with an account type (TFSA, RRSP, FHSA, non-registered, other), the institution and the owner. The list of accounts is configurable.
    - Deposits into and withdrawals from an investment account are logged, since they are how the Income page knows how much we invested.
- **Currencies**
    - Investments are mostly in USD, CAD and INR. The currency rules for the whole app are in [[High level Idea]].
    - Each holding and total is shown in its original currency, in CAD at the time of investment, and in CAD now.
- **Share prices**
    - Entered by hand each weekend for the stocks we hold, since the app is local and not always running.
    - The latest price is prefilled, so we only change what moved.
- **Average cost, gains and superficial loss** (calculated by the app, for accounts that are taxed, not TFSA, RRSP or FHSA)
    - Average cost: for each person and holding, the average cost per share across all shares bought, as used for Canadian taxes. Fees are included in the cost. It is kept in CAD, using the exchange rate entered on each trade, and updates after every buy and sell.
    - Realized gain or loss: calculated on every sale as the sale proceeds (in CAD, after fees) minus the average cost of the shares sold.
    - Superficial loss: when a sale is at a loss, the app checks whether the same stock was bought, by either of us in any account, in the 30 days before or after the sale, and still held 30 days after. If so, the loss is marked as superficial, is not counted as a realized loss, and is added to the cost of the shares bought back.
    - The check is re-run when trades are added or edited, since a later purchase can make an earlier loss superficial. Affected sales are flagged.
- **Validation**
    - Blocks the save:
        - Quantity, price and amount must be above zero.
        - Date, ticker or name, account and owner are required.
        - A sell cannot be larger than the shares held on that date.
        - A maturity date cannot be before the start date.
    - Warns but allows the save:
        - The date is far in the future or more than about a year in the past.
        - A price is very different from the last known price.
        - A possible duplicate (same date, ticker, quantity and price).
        - A price has not been updated for a held stock for several weeks.
        - A sale at a loss that would be superficial because of a recent or later purchase by either of us.
- **Editing and mistakes**
    - Entries can be edited or deleted.
    - Deleting hides the entry instead of erasing it, so a mistake can be undone.
    - Holdings and gains are recalculated after every change.

### Analyze
Ranges: the standard ranges from the main doc. All views can be filtered by person and by account.
- **What we hold**
    - Current holdings with quantity, average cost, latest price, value and gain or loss.
    - Total value across all investments, and by account, account type, currency and kind of investment.
    - Each holding and total in original currency, in CAD at the time of investment, and in CAD now.
- **History of one investment**
    - Open any stock or fixed-term investment to see its full history, newest first: buys, sells, dividends, interest and payouts, splits, transfers, price or value updates, and for a fixed-term investment its start, payouts and maturity.
    - Each line shows the date, what happened, the amount in original currency and in CAD, and the running quantity and average cost (for stocks) or the running amount received (for fixed-term).
    - A chart of its value over time, with markers for each buy, sell and payout.
    - Filterable by date range and by type of event.
- **Return and interest per investment**
    - For each stock, fund and fixed-term investment: interest or dividends received, gain or loss, and return, over any of the standard ranges (for example last 3 months, 6 months, this financial year, last year, or since we started).
    - Fixed-term: interest received so far, interest still to come, and the effective return over the term.
    - Shown in the original currency and in CAD.
    - A table comparing all investments side by side for the chosen range, sortable by return.
- **How it is doing**
    - Money we put in versus what it is worth now, over time.
    - Return over time, taking into account when money was added.
    - Return in the original currency, and return in CAD, so the effect of exchange rates is visible (for example a USD or INR holding that gained in its own currency but lost in CAD).
    - The gain or loss split into investment return and exchange-rate effect.
    - Return by account and by holding.
    - Realized gains and losses from sales, by year, by person and by holding, with superficial losses shown separately (Taxes will need these in v2).
    - Average cost per holding over time.
- **Income from investments**
    - Dividends and interest received by month and year, split into paid out and reinvested.
    - Timeline of upcoming maturities for fixed-term investments, with the amount and the date.
- **How much we invest**
    - Money deposited into investment accounts over each range, as a share of net pay (shown on the Income page).
    - Contribution room used for each registered account type (TFSA, RRSP, FHSA) for each of us.
    - The yearly limits are editable settings, since they change every year.
    - Each person's starting room is entered once for each account, as of a date, from the CRA figures, since the app cannot look it up. After that, the app tracks how much our deposits have used and how much is left.
- **Visualizations**
    - Interactive, with drill-down to the entries behind a chart, as elsewhere.
    - Value over time as a line, with contributions as a second line; allocation as a donut; return by holding as bars; maturity timeline.

### Data
- Stock trades are saved in `stocks.csv`, fixed-term investments in `fixed_investments.csv`, and other investments in `other_investments.csv`.
- Exchange rates, share prices and account deposits are saved in these same files, not in separate ones.
- The exact structure is discussed in the Data Model doc: [[Data Model]].

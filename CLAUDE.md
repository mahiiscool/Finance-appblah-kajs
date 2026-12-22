# Money app notes

## Every change gets a What's new entry
The in app What's new page (More tab) reads `changelog.json`. With every commit that changes what the user sees or how the app behaves:

1. Add a new object at the TOP of `changelog.json` with `v` one higher than the current highest, today's `date` (YYYY-MM-DD), a short `title`, and `items`.
2. Each item has `type` (`new`, `fix`, or `change`) and `text` in plain, casual language a non coder understands.
3. Never use dashes or hyphens in the text.
4. Run `node tests/set-version.mjs`. It writes the new version into `sw.js`, `index.html`, `styles.css`, `core.js` and `app.js`. The phone only opens the copy saved with a version, so without this nobody gets the change, and a file with the wrong version stops the update.

Several small changes on the same day can share one entry.
5. Lines only about Mahi's own budget (his numbers, Mom, Dad) get `"who": "mahi"` so other people never see them. An entry whose title is Mahi only gets a `"titleAll"` for everyone else.

## Other people use this app
Mahi's girlfriend uses it on her own phone with the blank setup (persona `blank`) and never sees the chat. Anything Mahi specific must check `mahi()`. When a feature is added or changes, update the `GUIDE` list in app.js (the How to use this app page) in plain words, and the `TOUR` if it changes the basics.

## Saved data
The app is installed on Mahi's iPhone with real data. Never change vault.js, the IndexedDB name, or the encryption. Any change to saved state goes in a one time migration run from `startSession`, safe to run twice.

## Run the tests before every push
`node tests/run-all.mjs` runs every suite in `tests/` in headless Chrome (needs Node 22+ and Google Chrome, nothing to install). It must end with "All suites passed". If anything fails, fix it before pushing. `tests/suite-stress.mjs` loads made up lives into the real app and checks rules that must always hold (the rules are in `tests/stress-page.js`). A failure prints a seed, and `STRESS_SEED=<seed> STRESS_N=1 node tests/suite-stress.mjs` replays it. When you add a new kind of money data, add it to the made up lives and add a rule for it. After a big money change also run it with a new seed and `STRESS_N=3000`.

GitHub runs the same tests on every push and pull request (`.github/workflows/test-and-publish.yml`), and only publishes main when they pass.

Never push with a failing test, and never change a test just to make it pass unless the test itself was wrong.

When you add a feature or fix a bug, add checks for it to a `tests/suite-*.mjs` file (or a new one). Each check uses `fresh(state)` so it starts from its own saved data. Money logic (paychecks, close out, leftover, rollover, refunds, IOUs, funds, yearly costs, trips) always gets a test.

## Money rules
* One formula per number. Totals come from the shared formulas near the top of the data helpers in app.js (`spentIn`, `spentMonth`, `fixedPlan`, `monthBudget`, `weekLeft`, `payLeft`, `monthNeed`). Never add up purchases or budgets again on a screen. `tests/suite-one-formula.mjs` fails if you do.
* A purchase comes out of exactly one place, set by the Paid from choice (`src`). Never set two of paidFromSavings, fromTrip, fromFund, fromYearly, household on one purchase.
* Amounts are stored rounded to whole cents with `C.round2`. `moneyTidy` cleans any that are not.
* Check my numbers (`dataCheck`) lists anything impossible. When you add a new kind of money data, add a check for it there too.
* A finished month uses the budget and pay it had (`budgetFor`, `freqFor`, `usualPay`, `fixedMonth`), saved in `S.monthNotes` by `keepMonth`. Never read `S.budget` directly for a past month.
* A closed month can still change. What was moved is `leftover.moved`, what was pulled is `S.pulled`, and `closeOut` and `leftToMove` work out the difference every time, so never treat a moved month as finished for good.
* The Trackers tab (IOUs in `S.ious`, time off in `S.timeOff`) is only notes. No money number may ever read it, and nothing on it may add a purchase or move a balance. The stress test checks this. `forOther` and `fromTrip` stay on old purchases so past months never change. New purchases never get `forOther`.
* Overspending comes out of the next week, always. `spreadHist` only keeps old weeks at the limits they had.
* Yearly costs: General savings plus what is set aside only ever goes down by what was paid. A shortfall is a `YR_COVER` entry that `goalTotal('gen')` subtracts, and deleting a yearly cost moves its money to General savings with the same dates, so closed months stay closed.
* With Card balances on, anything the app calls moved to savings goes through `moveIn` and is undone with `moveBack`.

# Ratebell: what it is and how we know it works

Port 5233, tests 5333.

**Buyer.** The owner or personal-lines manager of an independent insurance agency. It places home and auto policies with several carriers.

**Their job today.** Rates go up, and clients find out when the renewal arrives. Some leave. So the team asks other carriers for a price before the renewal. Doing that for every client takes too long, and it is pointless when all the carriers went up. Doing it only after a client calls is too late.

**Promise.** You see which renewals a filed rate change will touch, how much money is at stake, and whether your other carriers filed less. We never promise a client's price or a saving.

**The one group we serve better.** Agencies that want the warning before the renewal offer exists, and that don't have a system that re-quotes by itself. Those systems wait for the new premium. A state's list of filings comes out earlier.

## The full journey
1. Move the sign on the home page, or open a filled sample with no account. Or sign up.
2. Add the renewal list as CSV or Excel, and check the columns.
3. Add the state's rate list as PDF, a spreadsheet for any state, or a carrier's notice.
4. Say which companies in the state's list are your carriers.
5. Look at filings we couldn't read with certainty.
6. See this week's renewals, sorted by money at stake.
7. Open one. See the filing, the range and what your other carriers filed. Choose what to do and who does it.
8. Change the letter, then save it as PDF or open it in your own email.
9. Close the renewal by hand, or by adding next month's list. Compare the filed average with what the client paid.
10. Open a closed renewal again when that was wrong. The history keeps how it had ended, with the new premium and the carrier. Only an owner can delete a renewal that was closed, or a rate list it was judged on.

## Acceptance criteria
1. A stranger opens a filled, marked sample from the home page in one click, and every screen has something in it.
2. The street on the home page gives the same answer as the code behind the product.
3. Oklahoma's report and Mississippi's bulletin are read as they are published. On unseen lists the reader is right more often than a keyword search, and the results are published with what went wrong.
4. A filing the reader is unsure about is not used until a person has filled it in.
5. A carrier is only joined to a company in the state's list when the name is the same or a person says so.
6. Every line, choice and ending does what it says, and each can be undone or corrected.
7. The same list added twice doubles nothing, and corrections stay.
8. When several filings may apply, the page shows a range, never one made-up number.
9. No workspace can read or change another's data. Emails leave out client names.
10. Plan limits hold, and without Stripe keys nothing pretends to take money.
11. Every page passes automated WCAG 2.1 AA checks and fits a screen 360 pixels wide.
12. Once a renewal was closed, only an owner can delete it or the lists it was judged on, and taking the end back loses nothing.

## Not in version one
- Quotes, or a link to a rater. Ratebell says which clients to quote.
- A direct link to an agency system. It works by CSV and Excel.
- Fetching the state's lists by itself. A person downloads them.
- PDF lists of states other than Oklahoma and Mississippi.
- Commercial lines.
- A forecast for one client from their home, car or claims.

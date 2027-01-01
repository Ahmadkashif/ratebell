# Status of Ratebell, 2026-12-31

121 unit and API tests and 22 browser tests pass. The browser tests walk the full journey at laptop and phone size (360 pixels) on a production build. All of it ran from a clean copy. There a backup was made and restored, and the Docker image was built, started and opened a sample.

| # | Criterion | State | Proof |
|---|---|---|---|
| 1 | Filled, marked sample in one click | passed | `journey.spec.ts`, "the sample is full" opens every screen |
| 2 | The street gives the same answer as the engine | passed | `journey.spec.ts`, "the street on the home page agrees with the engine" |
| 3 | Reads both states' PDFs, better than a keyword search on unseen lists | passed | 49 of 51 against 41, see the README and its caveats. `renewals.test.ts` reads lists drawn in the same layout |
| 4 | An unsure filing waits for a person | passed | `renewals.test.ts`, "what it doesn't say clearly". `journey.spec.ts`, "a Mississippi filing that is unclear" |
| 4a | A renewal isn't called safe while a filing for its carrier can't be read | passed | `renewals.test.ts`, "a filing nobody could read". `journey.spec.ts`, "a change nobody could read" |
| 4b | "Filed less" is said only of a carrier that filed, and "no change listed" of the rest | passed | `renewals.test.ts`, "a carrier with nothing listed". `engine.test.ts` |
| 4c | Excel's percent cells are read as shown, and a bare 0.125 is asked about | passed | `engine.test.ts`, "spreadsheets of rate changes". `renewals.test.ts` |
| 4d | "No rise is listed" says in the same sentence how far the list runs | passed | `engine.test.ts`, `renewals.test.ts` |
| 5 | Carriers are joined by the same name or by a person | passed | `renewals.test.ts`, "Oklahoma's report" |
| 6 | Every line, choice and ending works and can be undone | passed | `renewals.test.ts`. `journey.spec.ts`, "every line, every choice and every ending" |
| 7 | The same list twice doubles nothing | passed | `renewals.test.ts` |
| 8 | Several filings give a range | passed | `engine.test.ts`, `renewals.test.ts` |
| 9 | Workspaces are kept apart, and emails name no client | passed | `isolation.test.ts`, every address with an id and every method. `renewals.test.ts` |
| 10 | Plan limits, no pretend payments | passed | `plans.test.ts` |
| 11 | WCAG 2.1 AA checks, 360 pixels | passed | axe on every page in `journey.spec.ts` |
| 12 | A closed renewal, and the lists it was judged on, are deleted by an owner only, and taking the end back loses nothing | passed | `finished.test.ts`, which also upgrades an older database. `journey.spec.ts`, "a colleague joins and works" |

## What the owner needs to do, most important first
1. **Ask agencies whether they would pay for this warning.** We found no proof that they do. Products that re-quote renewals by themselves are the main rival.
2. **Compare filed averages with real renewals.** Two or three agencies with last year's list would show how often the average is close. We haven't tested that.
3. Have a lawyer review the privacy and terms pages, and write the data agreement that agencies may ask for. Both pages are drafts. Ratebell stores client lines without its own encryption.
4. Decide which state comes next. PDFs are read for Oklahoma and Mississippi only. Read the state's terms before collecting its lists by program.
5. Set `CONTACT_EMAIL` and the mail server. Until then, contact messages wait in the outbox (`npm run outbox`).
6. Add the Stripe keys, choose hosting and run a trademark search on the name.

## Website
Lighthouse on the production build, on this computer, which was busy with other work. Phone setting, performance: home 99, how it works 99, pricing 100, sign-up 94. Earlier runs on the same busy computer gave 91 for home and 79 to 99 for sign-up. Laptop setting: 100 on all four. Accessibility is 100 on all of them. The home page is about 234 KB on a phone before pictures. `npm audit` found no known problems.

## Changes to the shared base
- `tests/api/isolation.test.ts` used example notes. It now uses carriers. Nothing else changed in it.

## Known limits
- A filed change is an average. It doesn't give one client's price, and doesn't show who is cheapest.
- A state that changes its layout can break the reader. Rows it can't read are counted on the page.
- We didn't check from a second source whether a single date in Oklahoma's report is for new clients or for renewals.
- Maine's site refused our request. Tennessee's and Texas's could not be reached from here. We didn't look for a way round.
- A month missing between two monthly lists is not noticed. "The list runs to" gives the last day of the newest list.
- A new program with no renewal date is taken as no change for people who already have a policy.
- We wrote the answer keys for the measurements ourselves.
- Most market figures come from search summaries, and `docs/MARKET.md` says which.
- The name had a web search, not a trademark search.
- Stripe and email were tested with stand-ins, not real accounts.

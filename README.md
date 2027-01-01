# Ratebell

Ratebell is for independent insurance agencies. Insurers tell the state about a rate change before clients feel it. Ratebell joins the state's list to your renewal list. It shows which clients renew after a change starts, how much money is at stake, and whether your other carriers filed less.

A filed change is an average over all of a carrier's customers. It isn't a quote or a client's price. The agency decides what to do.

![The home page](docs/screenshots/home-laptop.png)

## Run it

You need Node 24 or newer.

```sh
npm ci
npm run dev        # http://127.0.0.1:5233
```

Choose "Open the sample agency" on the home page. It needs no account. The database and files go into `./data`.

Or with Docker:

```sh
docker compose up --build
```

| Command | What it does |
|---|---|
| `npm test` | Engine and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Builds, then walks the full journey in Chrome at laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run seed` | Makes a sample workspace with its own sign-in |
| `npm run outbox` | Shows emails that were not sent because no mail server is set |
| `npm run backup` | Copies the database and files to a new folder |

`GET /api/health` answers when the database can be used. Migrations run when the server starts.

## Settings

Copy `.env.example` to `.env`. Everything is optional on your own computer. In production you need `APP_URL` with https, `AUTH_SECRET`, `SMTP_URL`, `MAIL_FROM` and `CONTACT_EMAIL`. Payments switch on only when all five Stripe settings are there. Without them people get the free trial and nothing pretends to take money.

## Backup and restore

`npm run backup` is safe while the app runs. To restore, stop the app, move the current `DATA_DIR` aside, put the backup folder in its place, and start the app. Keep `AUTH_SECRET` the same, or everyone has to sign in again.

**Before you add real clients.** Agencies must protect client data. Hosting this for others needs encrypted disks and backups, a written agreement and a legal review. Ratebell stores client lines without encrypting them itself.

## How it works

- `src/engine/` has no framework code. `filings.ts` reads the two states' PDF lists, `ratesheet.ts` reads a spreadsheet of changes, `book.ts` reads a renewal list, `carriers.ts` suggests which legal companies are a carrier, and `forecast.ts` decides what a filing means for a renewal.
- `src/product/` stores renewals, lists and matches, and makes the letter and the exports.
- `src/server/` is the account and workspace code.
- A change touches a renewal when it starts after the last renewal and on or before the next one.
- Several filings that may apply give a range. A person can leave out the one that is for another program.
- Once a renewal was closed, only an owner can delete it or a rate list it was judged on. Taking the end back leaves the old end, premium and carrier in the history.

## Measured against the simple way

**Reading a state's list.** We used real lists that the reader had not seen. After each round we fixed what went wrong and took new lists. "Right" means the company, line, date and percent are all right. The simple way takes the first percent in each filing, the second date, and a word such as "homeowner" for the line.

| Lists not seen before | Personal changes | Ratebell right | Wrong number | Simple way right |
|---|---|---|---|---|
| Oklahoma, January to November 2026, home and auto | 233 | 233 | 0 | Not tried |
| Mississippi, first five bulletins | 34 | 29 | 0 | 27 |
| Mississippi, six older bulletins | about 95 | about 84 | 1 | Not tried |
| Mississippi, last five bulletins | 51 | 49 | 0 | 41 |

The simple way's figures are the kind ones: we also counted it right when it called an umbrella, dwelling or mobile home filing "other". Counted strictly it got 19 and 30. In the last five bulletins it had 2 wrong numbers, 2 missing dates and 5 wrong lines.

Ratebell's rows that weren't right were left blank or marked for a person, except the one wrong number. After the last round we added one more wording, and didn't measure it again on new lists.

**How early the warning comes.** In 19 Mississippi bulletins, 51 personal filings were rises of 10% or more. Half of them started 76 days or more after the end of the bulletin's month. 45 had at least 30 days, and 3 had started already. A rise reaches new clients for a year after it starts. If renewals were spread evenly over that year, 94% to 98% of them would still be 60 days away or more when the list comes out, up to a month late. That last figure is a calculation, not a count of real clients.

Read these with care:
- We wrote the answers ourselves, and nobody else has checked them. For the simple way, the answers are Ratebell's own output after we had checked it.
- We didn't check from a second source whether a single date in Oklahoma's report is for new clients or for renewals.
- We have not compared a filed average with what real clients paid. The Results page is there to find out.

## Limits

- PDF lists of Oklahoma and Mississippi only. Other states go in by spreadsheet or by typing a notice. A new layout from a state can break the reader.
- Home, auto and other personal lines. No commercial lines.
- A person downloads the lists. Ratebell doesn't fetch them.
- It can't tell which program a policy is in, or see a rise that comes from the policy itself.
- It doesn't quote, and doesn't say who is cheapest.

See `docs/PRODUCT.md`, `docs/MARKET.md`, `STATUS.md`, `DATA_LICENSES.md` and `brand/BRAND.md`.

## Licence

AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.

import { expect, type Page, test } from "@playwright/test";
import { STATES } from "../../src/engine/book";
import { forecast, LINES, pct } from "../../src/engine/forecast";
import { CHOICES, OUTCOMES } from "../../src/product/types";
import { addDays, dollars } from "../../src/product/words";
import { mississippi, oklahoma } from "../api/papers";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, signIn, signUp } from "./helpers";

const errorsOn = (page: Page) => { const all: string[] = []; page.on("pageerror", (e) => all.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) all.push(m.text()); }); return all; };
const day = (n: number) => addDays(new Date().toLocaleDateString("en-CA"), n), file = (name: string, rows: string[]) => ({ name, mimeType: "text/csv", buffer: Buffer.from(rows.join("\n")) });
const sample = async (page: Page) => { await page.goto("/"); await page.getByRole("button", { name: "Open the sample agency" }).first().click(); await page.waitForURL("**/app"); };
const saved = async (page: Page, act: () => Promise<unknown>) => { await Promise.all([page.waitForEvent("load"), act()]); await page.waitForLoadState("networkidle"); };
const gets = async (page: Page, act: () => Promise<unknown>, ends: RegExp) => { const got = page.waitForEvent("download", { timeout: 30_000 }); await act(); expect((await got).suggestedFilename()).toMatch(ends); };
const fold = (page: Page, title: string | RegExp) => page.locator("summary").filter({ hasText: title }).click();
const HEAD = "Insured,Policy Number,Company,Line of Business,Expiration Date,Premium";
async function addBook(page: Page, rows: string[], state = "OK") {
  await page.goto("/app/book"); await page.getByLabel("Your renewal list, as CSV or Excel").setInputFiles(file("book.csv", [HEAD, ...rows]));
  await page.getByLabel("State for all of them").selectOption(state); await page.getByRole("button", { name: `Save ${rows.length} row` }).click(); await expect(page.getByText(/renewals? read:/)).toBeVisible();
}
async function notice(page: Page, company: string, change: string, line = "home", state = "OK") {
  await page.goto("/app/lists"); await fold(page, "One notice from a carrier"); await page.getByLabel("Company named in the notice").fill(company); await page.getByLabel("State", { exact: true }).last().selectOption(state); await page.locator("#n-line").selectOption(line);
  await page.getByLabel("First renewal date").fill(day(-10)); await page.getByLabel("Change, in percent").fill(change); await page.getByRole("button", { name: "Save this notice" }).click(); await expect(page.getByText(/1 filing read/)).toBeVisible();
}
const open = async (page: Page, client: string, box = "todo") => { await page.goto(`/app?box=${box}`); await page.getByRole("link", { name: new RegExp(client) }).first().click(); await page.waitForURL("**/renewals/**"); };

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});

test("two lists become a renewal to re-shop, with a letter and an ending", async ({ page }) => {
  test.setTimeout(240_000); const errors = errorsOn(page); await signUp(page); await expect(page.getByRole("heading", { name: "Find out who is about to be hit" })).toBeVisible(); await checkPage(page);
  const pdf = await oklahoma("Homeowners", [day(-200), day(-5)], [{ company: "Nine Elms Insurance Company", number: "ELMS-900300001", fresh: day(-40), renew: day(-10), pct: 18.4 }, { company: "Copper Kettle Casualty Company", number: "KETL-900300002", fresh: day(-40), renew: day(-10), pct: 4 }]);
  await page.goto("/app/lists"); await page.getByLabel("The state's list, as PDF").setInputFiles({ name: "report.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) }); await page.getByRole("button", { name: "Read this list" }).click(); await expect(page.getByText("2 filings read, 2 of them new.")).toBeVisible();
  await page.getByRole("link", { name: "Open this list" }).click(); await page.waitForURL("**/lists/**"); await expect(page.getByText("ELMS-900300001").first()).toBeVisible(); await checkPage(page);
  await addBook(page, [`Ana Ruiz,A1,Nine Elms,Home,${day(30)},"$2,000"`, `Bo Lee,A2,Copper Kettle,Home,${day(31)},1500`, `Cy Day,A3,Copper Kettle,Home,${day(-3)},1200`]); await checkPage(page);
  await page.getByRole("link", { name: /^Match 2 carriers/ }).click(); await page.waitForURL("**/carriers");
  for (const [short, legal] of [["Nine Elms", /Nine Elms Insurance Company/], ["Copper Kettle", /Copper Kettle Casualty Company/]] as const) { const form = page.locator("form", { has: page.getByText(`Which companies in the lists write your policies with ${short}?`) }); if (!(await form.isVisible())) await fold(page, short); const box = form.getByLabel(legal).first(); if (!(await box.isChecked())) await box.check(); await saved(page, () => form.getByRole("button", { name: /^(Yes|Save)/ }).click()); }
  await checkPage(page); await page.goto("/app"); await expect(page.getByRole("heading", { name: "1 renewal to work on this week" })).toBeVisible(); await expect(page.getByText("these clients would pay $368 more")).toBeVisible(); await gets(page, () => page.getByRole("link", { name: "Download these for Excel" }).click(), /\.xlsx$/);
  await open(page, "Ana Ruiz"); await expect(page.locator(".verdict")).toContainText("Re-shop"); await expect(page.locator(".verdict")).toContainText("$2,368"); await checkPage(page);
  // Leaving the filing out takes the advice away, and putting it back returns it.
  await saved(page, () => page.getByRole("button", { name: /^Not this policy/ }).click()); await expect(page.locator(".verdict")).toContainText("Leave it"); await saved(page, () => page.getByRole("button", { name: /^Put it back/ }).click()); await expect(page.locator(".verdict")).toContainText("Re-shop");
  await saved(page, () => page.getByRole("button", { name: Object.values(CHOICES)[0]!, exact: true }).click()); await expect(page.getByRole("button", { name: Object.values(CHOICES)[0]!, exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Note", { exact: true }).fill("Quote asked"); await page.getByRole("button", { name: "Save note" }).click(); await expect(page.getByText("Saved.")).toBeVisible();
  await fold(page, "Write to Ana Ruiz"); await expect(page.getByLabel("Letter to Ana Ruiz")).toHaveValue(/18\.4%/); await gets(page, () => page.getByRole("button", { name: "Save as PDF" }).click(), /\.pdf$/); await checkPage(page);
  await fold(page, "Close this renewal"); await page.getByLabel(OUTCOMES.moved).check(); await page.getByLabel("Which carrier?").fill("Copper Kettle"); await page.getByLabel("New premium, if you know it").fill("2100"); await saved(page, () => page.getByRole("button", { name: "Close this renewal" }).click());
  await expect(page.getByRole("heading", { name: "Moved to Copper Kettle" })).toBeVisible(); await expect(page.getByText("The new premium is $2,100, up from $2,000.")).toBeVisible(); await checkPage(page);
  await page.goto("/app/results"); await expect(page.locator("main")).toContainText("Ana Ruiz"); await checkPage(page); await page.goto("/app/history"); await checkPage(page);
  await open(page, "Ana Ruiz", "done"); await saved(page, () => page.getByRole("button", { name: "Open it again" }).click()); await page.getByRole("button", { name: "Delete this renewal" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await page.waitForURL("**/app"); await expect(page.getByText("Ana Ruiz")).toHaveCount(0);
  await page.goto("/app/lists"); await page.getByRole("button", { name: "Delete" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a Mississippi filing that is unclear waits for a person", async ({ page }) => {
  await signUp(page); const pdf = await mississippi("JUNE 2026", [{ company: "COPPER KETTLE CASUALTY COMPANY", number: "KETL-900300004", text: ["The company files to revise its Heirloom Vehicle rates, resulting in an overall rate increase of 12%."], fresh: day(-30), renew: day(-12) }]);
  await page.goto("/app/lists"); await page.getByLabel("The state's list, as PDF").setInputFiles({ name: "bulletin.pdf", mimeType: "application/pdf", buffer: Buffer.from(pdf) }); await page.getByRole("button", { name: "Read this list" }).click(); await page.getByRole("link", { name: "Open this list" }).click(); await page.waitForURL("**/lists/**");
  await expect(page.locator("main")).toContainText("Heirloom Vehicle"); await checkPage(page); const form = page.locator("form.fix").first(); await form.getByLabel("Line").selectOption("auto"); await saved(page, () => form.getByRole("button", { name: "Save" }).click());
  await page.goto("/app/lists"); await expect(page.getByText(/to look at/)).toHaveCount(0);
});

test("a change nobody could read is shown on the renewal, and 0.125 is asked about", async ({ page }) => {
  test.setTimeout(120_000); await signUp(page); await page.goto("/app/lists"); await fold(page, "A spreadsheet, for any state"); const pick = page.getByLabel("A spreadsheet of rate changes, as CSV or Excel"), top = "Company,Line,Renewals,Change,Filing number", row = (c: string, l: string, x: string, n: string) => `${c},${l},${day(-10)},${x},${n}`;
  await pick.setInputFiles(file("r.csv", [top, row("Nine Elms Insurance Company", "Auto", "0.125", "ELMS-1"), row("Copper Kettle Casualty Company", "Auto", "0.04", "KETL-1")])); const save = page.getByRole("button", { name: "Save 2 rows" }); await expect(save).toBeDisabled(); await page.getByLabel("0.125%, already in percent").check(); await expect(page.locator(".wide")).toContainText("0.125%"); await page.getByLabel("12.5%, a part of one").check(); await expect(page.locator(".wide")).toContainText("12.5%"); await checkPage(page); await save.click(); await expect(page.getByText(/2 filings read/)).toBeVisible();
  await pick.setInputFiles(file("h.csv", [top, row("Nine Elms Insurance Company", "Home", "see filing", "ELMS-2"), row("Copper Kettle Casualty Company", "Home", "4%", "KETL-2")])); await expect(page.getByText("1 row will wait for you")).toBeVisible(); await page.getByRole("button", { name: "Save 2 rows" }).click(); await expect(page.getByText("1 filing needs a person to read it")).toBeVisible();
  await addBook(page, [`Ana Ruiz,A1,Nine Elms Insurance Company,Home,${day(30)},2000`, `Bo Lee,A2,Copper Kettle Casualty Company,Home,${day(31)},1500`]); await page.goto("/app"); await expect(page.locator(".rows")).toContainText("no figure we could read"); await expect(page.locator(".rows")).not.toContainText("No change listed"); await checkPage(page);
  await page.goto("/app?box=quiet"); await expect(page.locator(".rows")).toContainText("your lists don't say how far they run"); await open(page, "Ana Ruiz"); await expect(page.locator(".verdict")).toContainText("Check the filing"); await checkPage(page); await page.getByRole("link", { name: "Read filing ELMS-2" }).click(); await page.waitForURL("**/lists/**"); await expect(page.locator("form.fix")).toHaveCount(1);
  await page.getByLabel("Change, in percent").fill("22"); await saved(page, () => page.locator("form.fix").getByRole("button", { name: "Save" }).click()); await open(page, "Ana Ruiz"); await expect(page.locator(".verdict")).toContainText("Copper Kettle Casualty Company has filed at least 5 points less.");
});

test("both made-up lists, a wrong file and unusable rows", async ({ page }) => {
  test.setTimeout(120_000); await signUp(page); await page.goto("/app/book"); await gets(page, () => page.getByRole("link", { name: "Download the made-up list" }).click(), /\.csv$/); await page.getByRole("button", { name: "Try it with our made-up list" }).click(); await expect(page.getByText(/We can read \d+ rows/)).toBeVisible(); await checkPage(page); await page.getByRole("button", { name: /^Save \d+ rows/ }).click(); await expect(page.getByText(/renewals read:/)).toBeVisible();
  await page.goto("/app/lists"); await fold(page, "A spreadsheet, for any state"); await page.getByRole("button", { name: "Try it with our made-up list" }).click(); await page.getByRole("button", { name: /^Save \d+ rows/ }).click(); await expect(page.getByText(/filings read/)).toBeVisible(); await checkPage(page);
  await page.goto("/app/book"); const pick = page.getByLabel("Your renewal list, as CSV or Excel"); await pick.setInputFiles(file("old.xls", ["x"])); await expect(page.getByText("That is an old Excel file.")).toBeVisible();
  await pick.setInputFiles(file("b.csv", [HEAD, `Ana,A1,Nine Elms,Home,${day(30)},2000`, "Bo,A2,Nine Elms,Home,not a date,1500"])); await expect(page.getByText("1 row can't be used.")).toBeVisible(); await expect(page.getByRole("button", { name: "Save 1 row" })).toBeEnabled();
  await page.goto("/app/lists"); await page.getByLabel("The state's list, as PDF").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") }); await page.getByRole("button", { name: "Read this list" }).click(); await expect(page.locator("form [role=alert]").filter({ hasText: /\w/ })).toBeVisible();
});

test("every line, every choice and every ending works", async ({ page }) => {
  test.setTimeout(240_000); await signUp(page); const lines = Object.keys(LINES);
  for (const l of lines) await notice(page, "Nine Elms Insurance Company", "21", l);
  await page.goto("/app/book"); await page.getByLabel("Your renewal list, as CSV or Excel").setInputFiles(file("b.csv", [HEAD, ...lines.map((l, i) => `Client ${i},P${i},Nine Elms Insurance Company,${LINES[l as keyof typeof LINES]},${day(20 + i)},1000`)])); await page.getByRole("button", { name: `Save ${lines.length} rows` }).click(); await expect(page.getByText(`${lines.length} renewals read`)).toBeVisible();
  await page.goto("/app"); for (let i = 0; i < lines.length; i++) await expect(page.getByRole("link", { name: new RegExp(`Client ${i}`) }).first()).toBeVisible();
  await open(page, "Client 0"); for (const c of Object.values(CHOICES)) { const b = page.getByRole("button", { name: c, exact: true }); await saved(page, () => b.click()); await expect(b).toHaveAttribute("aria-pressed", "true"); }
  for (const [how, words] of Object.entries(OUTCOMES)) { await fold(page, "Close this renewal"); await page.getByLabel(words, { exact: true }).check(); if (how === "moved") await page.getByLabel("Which carrier?").fill("Old Mill"); await saved(page, () => page.getByRole("button", { name: "Close this renewal" }).click()); await expect(page.getByRole("heading", { name: how === "moved" ? "Moved to Old Mill" : words, exact: true })).toBeVisible(); await saved(page, () => page.getByRole("button", { name: "Open it again" }).click()); }
});

test("every state can be chosen for a renewal list", async ({ page }) => {
  await signUp(page); await page.goto("/app/book"); await page.getByLabel("Your renewal list, as CSV or Excel").setInputFiles(file("b.csv", [HEAD, `Ana,A1,Nine Elms,Home,${day(30)},2000`]));
  for (const s of Object.keys(STATES)) { await page.getByLabel("State for all of them").selectOption(s); await expect(page.getByRole("button", { name: "Save 1 row" })).toBeEnabled(); }
});

test("the sample is full, and every file in it opens", async ({ page }) => {
  test.setTimeout(240_000); const errors = errorsOn(page); await sample(page); await checkPage(page);
  for (const b of ["todo", "working", "ended", "later", "quiet", "done"]) { await page.goto(`/app?box=${b}`); await expect(page.locator(".rows li").first(), b).toBeVisible(); await checkPage(page); }
  for (const p of ["lists", "carriers", "book", "results", "history", "settings"]) { await page.goto(`/app/${p}`); await checkPage(page); }
  await page.goto("/app"); await page.locator(".weeks a").nth(2).click(); await expect(page.getByRole("heading", { name: /^Renewing in the week from/ })).toBeVisible();
  await page.goto("/app"); await page.locator(".rows a").first().click(); await page.waitForURL("**/renewals/**"); await fold(page, /^Write to/); await gets(page, () => page.getByRole("button", { name: "Save as PDF" }).click(), /\.pdf$/); await checkPage(page);
  expect(errors).toEqual([]);
});

test("a colleague joins and works, then reset, rules, export and delete", async ({ page, browser }) => {
  test.setTimeout(240_000); const errors = errorsOn(page), email = await signUp(page), guest = newEmail("guest"); await notice(page, "Nine Elms Insurance Company", "20"); await addBook(page, [`Ana Ruiz,A1,Nine Elms Insurance Company,Home,${day(30)},2000`]);
  await openMenu(page); await page.getByRole("link", { name: "Settings" }).click(); await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage(); await theirs.goto(linkIn(lastMail(guest))); await checkPage(theirs); await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click(); await theirs.waitForURL("**/app");
  await open(theirs, "Ana Ruiz"); const mine = theirs.getByLabel("Who has it"); await saved(theirs, () => mine.selectOption({ label: "Guest (you)" })); await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0); await expect(theirs.getByText("An owner can change it.")).toBeVisible();
  // Once a renewal was closed, only an owner can delete it or the list it was judged on. Opening it again doesn't change that.
  await open(theirs, "Ana Ruiz"); await expect(theirs.getByRole("button", { name: "Delete this renewal" })).toBeVisible(); await fold(theirs, "Close this renewal"); await theirs.getByLabel(OUTCOMES.moved).check(); await theirs.getByLabel("Which carrier?").fill("Copper Kettle"); await theirs.getByLabel("New premium, if you know it").fill("2100"); await saved(theirs, () => theirs.getByRole("button", { name: "Close this renewal" }).click()); await saved(theirs, () => theirs.getByRole("button", { name: "Open it again" }).click());
  await expect(theirs.getByText(/This renewal was closed, so it stays\. Only an owner can delete it\. Ask /)).toBeVisible(); await expect(theirs.getByRole("button", { name: "Delete this renewal" })).toHaveCount(0); await checkPage(theirs);
  await theirs.goto("/app/lists"); await expect(theirs.getByText(/1 closed renewal was judged on it, so it stays\. Only an owner can delete it\. Ask /)).toBeVisible(); await expect(theirs.getByRole("button", { name: "Delete" })).toHaveCount(0); await checkPage(theirs); await theirs.goto("/app/history"); await expect(theirs.getByText("It was: Moved to Copper Kettle, new premium $2,100.")).toBeVisible(); await checkPage(theirs); await other.close();
  await page.goto("/app/lists"); await page.getByRole("button", { name: "Delete" }).click(); await expect(page.getByText(/1 closed renewal was judged on it, and will no longer show why\./)).toBeVisible(); await checkPage(page);
  await page.goto("/app"); await expect(page.locator(".rows")).toContainText("Guest");
  await page.goto("/app/settings"); await page.getByLabel("A rise worth acting on, in percent").fill("25"); await page.getByRole("button", { name: "Save rules" }).click(); await expect(page.getByText("Saved.")).toBeVisible(); await page.goto("/app"); await expect(page.getByRole("heading", { name: "Nothing to act on right now" })).toBeVisible();
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/"); await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click(); await page.waitForURL("**/sign-in?reset=1"); await signIn(page, email, "a brand new password");
  // The zone came from the browser when the workspace was made.
  await page.goto("/app/settings"); const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible(); await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  await gets(page, () => page.getByRole("link", { name: "Download everything" }).first().click(), /\.zip$/); await page.getByRole("button", { name: "Delete workspace" }).click(); await page.getByRole("button", { name: "Yes, delete workspace" }).click(); await page.waitForURL("**/welcome"); await checkPage(page); expect(errors).toEqual([]);
});

test("the street on the home page agrees with the engine", async ({ page }) => {
  await page.goto("/"); const said = page.locator(".told"), rise = page.getByLabel(/^Filed average/), from = page.getByLabel(/^For renewals from/); await expect(said).toContainText("3 of 4 Larkspur Lane clients");
  const want = forecast({ renews: "2027-03-07", term: 12, premium: 2480 }, [{ company: "x", also: [], number: "", line: "home", fresh: "2027-02-20", renew: "2027-02-20", pct: 30, note: "" }], [], "2027-01-01"); await rise.fill("30"); await expect(page.locator(".lane")).toContainText(dollars(2480 + want.dollars.high)); await expect(page.locator(".sign")).toHaveText(pct(30));
  await rise.fill("6"); await expect(said).toContainText("under a 10% mark"); await rise.fill("-5"); await expect(said).toContainText("less a year"); await from.fill("175"); await expect(said).toContainText("Nobody on this street is touched."); await page.getByLabel("Nine Elms").check(); await expect(said).toContainText("Every Nine Elms client");
  await rise.fill("20"); await page.locator(".lane").scrollIntoViewIfNeeded(); const lane = (await page.locator(".lane").boundingBox())!, sign = (await page.locator(".sign span").boundingBox())!; await page.mouse.move(sign.x + sign.width / 2, sign.y + sign.height / 2); await page.mouse.down(); await page.mouse.move(lane.x + 4, sign.y + sign.height / 2, { steps: 5 }); await page.mouse.up(); await expect(said).toContainText("3 of 3 Nine Elms clients");
  await page.goto("/pricing"); const book = page.getByLabel("Personal policies in your agency"); for (const [at, plan] of [["0", "Desk"], ["8", "Office"], ["15", "Region"]] as const) { await book.fill(at); await expect(page.getByRole("link", { name: `${plan} fits. Start free` })).toBeVisible(); }
});

test("menu, contact form and a wrong password", async ({ page }, info) => {
  await page.goto("/"); const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.locator("header").getByRole("link", { name: "Pricing" });
  if (info.project.name === "phone") {
    await expect(link).toBeHidden(); expect((await page.locator("header").boundingBox())!.height).toBeLessThan(80); const go = (await page.getByRole("button", { name: "Open the sample agency" }).first().boundingBox())!; expect(go.y + go.height).toBeLessThan(740);
    await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click();
  } else await expect(button).toBeHidden();
  await link.click(); await page.waitForURL("**/pricing");
  await page.goto("/contact"); await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there"); await page.getByRole("button", { name: "Send message" }).click(); await expect(page.getByText("Your message is saved")).toBeVisible();
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every page is accessible and fits the screen", async ({ page }) => {
  test.setTimeout(240_000);
  for (const p of ["/", "/how", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"]) { await page.goto(p); await checkPage(page); }
  await signUp(page); for (const p of ["/app", "/app/lists", "/app/carriers", "/app/book", "/app/results", "/app/history", "/app/settings", "/app/account"]) { await page.goto(p); await checkPage(page); }
});

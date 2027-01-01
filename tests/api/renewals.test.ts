import { expect, test } from "vitest";
import { LINES } from "@/engine/forecast";
import { readText, readXlsx } from "@/engine/table";
import { sampleFile } from "@/product/seed";
import { CHOICES, OUTCOMES } from "@/product/types";
import { addDays } from "@/product/words";
import { DEFAULT_ZONE } from "@/server/zone";
import { db } from "@/server/db";
import { join, lastMail, type Person, signUp, upload } from "./helpers";
import { mississippi, oklahoma } from "./papers";

const HEAD = ["Client", "Policy", "Carrier", "Line", "Renews", "Premium", "State", "Term"], columns = { client: 0, number: 1, carrier: 2, line: 3, renews: 4, premium: 5, state: 6, term: 7 }, day = (n: number) => addDays(new Date().toLocaleDateString("en-CA", { timeZone: DEFAULT_ZONE }), n);
type Row = { p: { id: string; number: string; choice: string; outcome: string; worker_id: string; final_premium: number; by_list: number }; f: { advice: string; why: string; range: { low: number; high: number }; dollars: { low: number; high: number }; rivals: { name: string; listed: boolean; high: number }[] }; own: { id: string; number: string }[]; skipped: { id: string }[]; box: string; week: boolean; days: number };
const book = (p: Person, rows: (string | number)[][]) => p.ok("POST", "/api/book", { name: "book.csv", columns, rows: [HEAD, ...rows.map((r) => r.map(String))] });
const all = async (p: Person) => (await p.ok("GET", "/api/renewals")).renewals as Row[];
const one = async (p: Person, number: string) => (await all(p)).find((r) => r.p.number === number)!;
const notice = (p: Person, company: string, line: string, pct: number, renew = day(-10), state = "OK") => p.ok("POST", "/api/lists/notice", { state, company, line, pct, renew });
const link = async (p: Person, name: string, legal: string[]) => { const c = (await p.ok("GET", "/api/carriers")).carriers.find((x: { name: string }) => x.name === name); return p.ok("PUT", `/api/carriers/${c.id}`, { legal }); };

test("Oklahoma's report and a renewal list become a work list", async () => {
  const p = await signUp(), file = await oklahoma("Homeowners", [day(-200), day(-5)], [{ company: "Nine Elms Insurance Company", number: "ELMS-900300001", fresh: day(-40), renew: day(-10), pct: 18.4 }, { company: "Copper Kettle Casualty Company", number: "KETL-900300002", fresh: day(-40), renew: day(-10), pct: 4 }]);
  const got = await p.ok("POST", "/api/lists", upload("ok.pdf", file)); expect(got).toMatchObject({ filings: 2, fresh: 2, look: 0, skipped: 0, odd: 0, report: { state: "OK", kind: "serff", from_day: day(-200), to_day: day(-5) } });
  expect(await book(p, [["Ana Ruiz", "A1", "Nine Elms Ins. Co.", "Home", day(30), 2000, "OK", 12], ["Bo Lee", "A2", "Copper Kettle", "Home", day(31), 1500, "OK", 12]])).toMatchObject({ read: 2, added: 2, unlinked: 1 });
  // The same name is linked at once. A part of a name waits for a person.
  expect(await one(p, "A1")).toMatchObject({ box: "todo", f: { advice: "call", range: { low: 18.4, high: 18.4 }, dollars: { low: 368, high: 368 } } });
  expect(await one(p, "A2")).toMatchObject({ box: "quiet", f: { advice: "unknown" } });
  await link(p, "Copper Kettle", ["COPPER KETTLE CASUALTY COMPANY"]);
  expect(await one(p, "A1")).toMatchObject({ box: "todo", week: true, f: { advice: "shop", rivals: [{ name: "Copper Kettle", listed: true, high: 4 }] } }); expect(await one(p, "A2")).toMatchObject({ box: "quiet", f: { advice: "leave" } });
  // The same file again changes nothing and repeats nothing.
  expect(await p.ok("POST", "/api/lists", upload("ok.pdf", file))).toMatchObject({ filings: 2, fresh: 0 }); expect((await one(p, "A1")).own).toHaveLength(1);
});

test("Mississippi's bulletin is read, and what it doesn't say clearly waits for a person", async () => {
  const p = await signUp(), file = await mississippi("JUNE 2026", [
    { company: "NINE ELMS INSURANCE COMPANY", also: ["Nine Elms Casualty Company"], number: "ELMS-900300003", text: ["The companies file to revise their Homeowners program, resulting in an overall rate increase of 14.2%."], fresh: day(-30), renew: day(-12) },
    { company: "COPPER KETTLE CASUALTY COMPANY", number: "KETL-900300004", text: ["The company files to revise its Heirloom Vehicle rates, resulting in an overall rate increase of 12%."], fresh: day(-30), renew: day(-12) },
    { company: "OLD MILL SURETY COMPANY", number: "OLDM-900300005", text: ["The company files to revise its Commercial Auto program, resulting in an overall rate increase of 9%."], fresh: day(-30), renew: day(-12) }]);
  expect(await p.ok("POST", "/api/lists", upload("ms.pdf", file))).toMatchObject({ filings: 2, look: 1, skipped: 1, report: { state: "MS", kind: "mississippi", from_day: "2026-06-01", to_day: "2026-06-30" } });
  await book(p, [["Ana", "M1", "Nine Elms Casualty Company", "HO3", day(20), 1000, "MS", 12], ["Bo", "M2", "Copper Kettle Casualty Company", "Auto", day(20), 1000, "MS", 6]]);
  expect((await one(p, "M1")).f.range.high).toBe(14.2); expect((await one(p, "M2")).f.advice).toBe("check");
  const { lists } = await p.ok("GET", "/api/lists"), odd = (await p.ok("GET", `/api/lists/${lists[0].id}`)).filings.find((f: { look: string }) => f.look);
  await p.ok("PATCH", `/api/filings/${odd.id}`, { line: "auto", pct: 12, renew: day(-12), fresh: "" }); expect((await one(p, "M2")).f.range.high).toBe(12);
  // A newer copy of the list must not undo the correction, and a filing can be switched off and on.
  await p.ok("POST", "/api/lists", upload("ms.pdf", file)); await p.ok("PATCH", `/api/filings/${odd.id}`, { off: true }); expect((await one(p, "M2")).f.range.high).toBe(0); await p.ok("PATCH", `/api/filings/${odd.id}`, { off: false }); expect((await one(p, "M2")).f.range.high).toBe(12);
});

test("files we can't use are refused in plain words, and leave nothing behind", async () => {
  const p = await signUp(), say = async (r: Response) => [r.status, (await r.json()).error as string] as const;
  for (const [name, data, words] of [["a.pdf", "not a pdf", "not a PDF"], ["b.pdf", "%PDF-1.4 broken", "can't be opened"], ["c.pdf", await oklahoma("Homeowners", [day(-9), day(-1)], []), "no filings"], ["d.pdf", await mississippi("JUNE 2026", [{ company: "OLD MILL SURETY", number: "OLDM-900300005", text: ["The company files a Commercial Auto increase of 9%."] }]), "no change to a home"]] as const) { const [status, error] = await say(await p.post("/api/lists", upload(name, data))); expect(status).toBe(415); expect(error).toContain(words); }
  expect((await p.ok("GET", "/api/files")).files).toHaveLength(0); expect((await p.ok("GET", "/api/lists")).lists).toHaveLength(0);
  expect((await say(await p.post("/api/lists/sheet", { name: "x", state: "OK", rows: [["Company"], ["A"]], columns: { company: 0 } })))[1]).toContain("Choose the columns");
  expect((await say(await p.post("/api/book", { name: "x", rows: [HEAD, ["", "", "", "", "", ""]], columns })))[1]).toContain("Row 2: No client name.");
});

test("every line, both terms and every choice and end work", async () => {
  const p = await signUp(), lines = Object.keys(LINES); let n = 0;
  for (const line of lines) await notice(p, "Nine Elms Insurance Company", line, 20);
  await book(p, lines.flatMap((line) => [6, 12].map((term) => ["Ana", `L-${line}-${term}`, "Nine Elms Insurance Company", LINES[line as keyof typeof LINES], day(40), 1000, "OK", term])));
  const rows = await all(p); expect(rows).toHaveLength(10); for (const r of rows) expect([r.p.number, r.f.advice, r.f.range.high, r.f.dollars.high]).toEqual([r.p.number, "call", 20, 200]);
  for (const choice of Object.keys(CHOICES)) for (const outcome of Object.keys(OUTCOMES)) { const id = rows[n++]!.p.id; await p.ok("PATCH", `/api/renewals/${id}`, { choice }); expect((await p.ok("GET", `/api/renewals/${id}`)).renewal.box).toBe(choice === "leave" ? "quiet" : "working"); await p.ok("PUT", `/api/renewals/${id}/end`, { outcome, premium: "1100", to: "Copper Kettle" }); const now = (await p.ok("GET", `/api/renewals/${id}`)).renewal; expect([now.box, now.p.outcome, now.p.final_premium]).toEqual(["done", outcome, 1100]); await p.ok("PUT", `/api/renewals/${id}/end`, { outcome: null }); expect((await p.ok("GET", `/api/renewals/${id}`)).renewal.box).not.toBe("done"); }
  expect((await p.call("PUT", `/api/renewals/${rows[9]!.p.id}/end`, { outcome: "moved" })).status).toBe(400);
});

test("a filing touches only the renewals after it starts, and one that isn't theirs can be left out", async () => {
  const p = await signUp(); await notice(p, "Nine Elms Insurance Company", "home", 15, day(30)); await notice(p, "Nine Elms Insurance Company", "home", 25, day(35));
  await book(p, [["Early", "E", "Nine Elms Insurance Company", "Home", day(29), 1000, "OK", 12], ["Same day", "S", "Nine Elms Insurance Company", "Home", day(30), 1000, "OK", 12], ["Both", "B", "Nine Elms Insurance Company", "Home", day(60), 1000, "OK", 12], ["Elsewhere", "X", "Nine Elms Insurance Company", "Home", day(60), 1000, "TX", 12], ["Past", "P", "Nine Elms Insurance Company", "Home", day(365 + 29), 1000, "OK", 12]]);
  expect((await one(p, "E")).f.range.high).toBe(0); expect((await one(p, "S")).f.range).toEqual({ low: 15, high: 15 }); expect((await one(p, "B")).f.range).toEqual({ low: 15, high: 43.75 }); expect((await one(p, "X")).f.advice).toBe("unknown"); expect((await one(p, "P")).f.range.high).toBe(43.75);
  const both = await one(p, "B"), off = both.own.at(-1)!; await p.ok("PATCH", `/api/renewals/${both.p.id}`, { skip: { filing: off.id, on: true } }); const left = await one(p, "B"); expect([left.own.length, left.skipped.length, left.f.range.low === left.f.range.high]).toEqual([1, 1, true]);
  await p.ok("PATCH", `/api/renewals/${both.p.id}`, { skip: { filing: off.id, on: false } }); expect((await one(p, "B")).own).toHaveLength(2);
});

test("this week's work is the most money first, as much as the agency can do", async () => {
  const p = await signUp(), { setup } = await p.ok("GET", "/api/setup"); await p.ok("PUT", "/api/setup", { ...setup, per_week: 2, ahead: 60 }); await notice(p, "Nine Elms Insurance Company", "home", 20);
  await book(p, [["A", "1", 1000, 10], ["B", "2", 5000, 50], ["C", "3", 3000, 20], ["D", "4", 9000, 61]].map(([c, n, m, d]) => [c!, n!, "Nine Elms Insurance Company", "Home", day(d as number), m!, "OK", 12]));
  expect((await all(p)).map((r) => [r.p.number, r.box, r.week])).toEqual([["1", "todo", false], ["3", "todo", true], ["2", "todo", true], ["4", "later", false]]);
  const res = await p.get("/api/renewals?week=1&as=xlsx"), sheet = readXlsx(new Uint8Array(await res.arrayBuffer()))[0]!.rows; expect(sheet.map((r) => r[2])).toEqual(["Client", "C", "B"]); expect(sheet[1]!.slice(8, 13)).toEqual(["3000", "+20%", "600", "600", "Call first"]);
});

test("the next list closes last year's renewal with what it really cost", async () => {
  const p = await signUp(); await notice(p, "Nine Elms Insurance Company", "home", 10, day(-400)); const row = (d: string, premium: number) => ["Ana", "K1", "Nine Elms Insurance Company", "Home", d, premium, "OK", 12], old = `${+day(0).slice(0, 4) - 1}-06-15`, now = `${day(0).slice(0, 4)}-06-15`;
  await book(p, [row(old, 1000)]); expect(await book(p, [row(now, 1120)])).toMatchObject({ added: 1, changed: 0, closed: 1 }); const rows = await all(p); expect(rows.map((r) => [r.p.outcome, r.p.final_premium, r.p.by_list])).toEqual([["kept", 1120, 1], [null, null, 0]]);
  const sheet = readXlsx(new Uint8Array(await (await p.get("/api/results")).arrayBuffer()))[0]!.rows; expect(sheet[1]!.slice(5, 8)).toEqual(["1000", "1120", "12"]);
});

test("a letter names the filing, says it is an average, and downloads as the person changed it", async () => {
  const p = await signUp(); await notice(p, "Nine Elms Insurance Company", "home", 18.4); await book(p, [["Ana Ruiz", "A1", "Nine Elms Insurance Company", "Home", day(30), 2000, "OK", 12], ["Bo", "A2", "Nine Elms Insurance Company", "Auto", day(30), 2000, "OK", 6]]);
  const url = `/api/renewals/${(await one(p, "A1")).p.id}/letter`, { text } = await p.ok("GET", url); for (const w of ["Dear Ana Ruiz", "18.4% on average", "average over all of its customers", "Oklahoma insurance department", "Please keep your policy in force"]) expect(text).toContain(w);
  expect((await p.ok("GET", `/api/renewals/${(await one(p, "A2")).p.id}/letter`)).text).toContain("We are still checking whether Nine Elms Insurance Company has filed");
  const res = await p.post(url, { text: `${text}\n\nŁukasz \u{1F600} ${"long".repeat(80)}` }); expect([res.status, res.headers.get("content-type")]).toEqual([200, "application/pdf"]); expect(new TextDecoder().decode((await res.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
});

test("people get work, and only those who asked get a message without names", async () => {
  const o = await signUp(), m = await join(o); await book(o, [["Ana Secret", "A1", "Nine Elms Insurance Company", "Home", day(30), 2000, "OK", 12]]); await m.ok("PUT", "/api/teller", { on: true });
  expect(await notice(o, "Nine Elms Insurance Company", "home", 18)).toMatchObject({ told: 1 }); const id = (await one(o, "A1")).p.id, email = db().prepare("select email from user where id = ?").get(m.userId) as { email: string }, mail = lastMail(email.email)!; expect(mail.subject).toContain("1 renewal to look at"); expect(mail.body).not.toContain("Ana"); expect(await notice(o, "Copper Kettle", "home", 1)).toMatchObject({ told: 0 });
  await o.ok("PATCH", `/api/renewals/${id}`, { worker: m.userId }); expect((await one(m, "A1")).p.worker_id).toBe(m.userId); expect((await o.call("PATCH", `/api/renewals/${id}`, { worker: (await signUp()).userId })).status).toBe(404);
  await m.ok("PATCH", `/api/renewals/${id}`, { choice: "shop" }); expect((await one(o, "A1")).box).toBe("working"); const { setup } = await o.ok("GET", "/api/setup"); expect((await m.call("PUT", "/api/setup", setup)).status).toBe(403);
});

test("new names in a list are offered, and only names from the lists can be linked", async () => {
  const p = await signUp(); await notice(p, "Paper Lantern Property Insurance Company", "home", 9); await book(p, [["Ana", "A1", "Paper Lantern", "Home", day(30), 2000, "OK", 12]]); type C = { id: string; name: string; offers: { name: string }[]; fresh: string[]; checked_by: string | null }; const c = async () => (await p.ok("GET", "/api/carriers")).carriers[0] as C;
  expect((await c()).offers.map((o) => o.name)).toEqual(["Paper Lantern Property Insurance Company"]); expect((await p.call("PUT", `/api/carriers/${(await c()).id}`, { legal: ["Somebody Else"] })).status).toBe(400);
  await link(p, "Paper Lantern", ["Paper Lantern Property Insurance Company"]); expect((await c()).fresh).toEqual([]); await notice(p, "Paper Lantern Indemnity Company", "home", 27); expect((await c()).fresh).toEqual(["Paper Lantern Indemnity Company"]);
  await link(p, "Paper Lantern", []); expect((await one(p, "A1")).f.advice).toBe("leave"); expect((await p.call("DELETE", `/api/carriers/${(await c()).id}`)).status).toBe(409);
});

test("deleting a list takes its filings out of the work", async () => {
  const p = await signUp(), { report } = await notice(p, "Nine Elms Insurance Company", "home", 18); await notice(p, "Copper Kettle", "home", 2); await book(p, [["Ana", "A1", "Nine Elms Insurance Company", "Home", day(30), 2000, "OK", 12]]); expect((await one(p, "A1")).box).toBe("todo");
  await p.ok("DELETE", `/api/lists/${report.id}`); expect((await one(p, "A1")).f).toMatchObject({ advice: "leave" }); await p.ok("DELETE", `/api/renewals/${(await one(p, "A1")).p.id}`); expect(await all(p)).toHaveLength(0);
});

test("the two sample files go through the same doors as real ones", async () => {
  const p = await signUp(), rates = readText(sampleFile("sample-rate-changes.csv")!), list = readText(sampleFile("sample-renewals.csv")!); expect((await p.get("/api/samples/sample-renewals.csv")).status).toBe(200); expect((await p.get("/api/samples/toString")).status).toBe(404);
  expect(await p.ok("POST", "/api/lists/sheet", { name: "r.csv", state: "OK", rows: rates, columns: { company: 0, line: 1, fresh: 2, renew: 3, pct: 4, number: 5 } })).toMatchObject({ filings: 13, odd: 0 });
  expect(await p.ok("POST", "/api/book", { name: "b.csv", rows: list, columns: { client: 0, number: 1, carrier: 2, line: 3, renews: 4, premium: 5, term: 6, contact: 7, handler: 8 } })).toMatchObject({ read: 18, badCount: 0 });
});

test("a full book stays quick", async () => {
  const p = await signUp(); for (const line of ["home", "auto"]) for (let i = 0; i < 12; i++) await notice(p, `Carrier ${String.fromCharCode(65 + i)}lpha`, line, i * 2);
  await book(p, Array.from({ length: 5000 }, (_, i) => [`Client ${i}`, `N${i}`, `Carrier ${String.fromCharCode(65 + (i % 12))}lpha`, i % 2 ? "Home" : "Auto", day(i % 360), 1000 + i, "OK", 12])); const t = Date.now(); expect(await all(p)).toHaveLength(5000); expect(Date.now() - t).toBeLessThan(3000);
});

const sheet = (p: Person, rows: string[][], more = {}) => p.post("/api/lists/sheet", { name: "rates.csv", state: "OK", columns: { company: 0, line: 1, renew: 2, pct: 3 }, rows: [["Company", "Line", "Renewals", "Change"], ...rows], ...more });
const letter = async (p: Person, r: Row) => { const { board, letterOf } = await import("@/product/desk"), { scoped } = await import("@/server/scoped"), at = db().prepare("select workspace_id id from policy where id = ?").get(r.p.id) as { id: string }; return letterOf(board({ id: at.id, data: scoped(at.id) }).find((x) => x.p.id === r.p.id)!, { agency: "Test", phone: "", person: "Pat" }); };
test("a filing nobody could read keeps its carrier's renewals from looking safe", async () => {
  const p = await signUp(), NINE = "Nine Elms Insurance Company", KET = "Copper Kettle Casualty Company"; expect((await sheet(p, [[NINE, "Home", day(-10), "see filing"], [KET, "Home", day(-10), "20%"], [KET, "", day(-10), "9%"]])).status).toBe(200);
  await book(p, [["Ana", "A", NINE, "Home", day(30), 1000, "OK", 12], ["Bo", "B", KET, "Home", day(30), 1000, "OK", 12], ["Cy", "C", NINE, "Home", day(-20), 1000, "OK", 12]]);
  const a = (await one(p, "A")) as Row & { waiting: { id: string; report: string; number: string }[] }; expect(a).toMatchObject({ box: "todo", f: { advice: "check" } }); expect(a.f.why).toContain("no figure we could read"); expect(a.waiting).toHaveLength(1);
  expect((await one(p, "C")).f.advice).toBe("leave"); const b = await one(p, "B"); expect(b.f.advice).toBe("check"); expect(b.f.rivals[0]).toMatchObject({ unread: true });
  expect(await letter(p, a)).toContain("We are still checking whether"); expect(await letter(p, a)).not.toContain("an average over all");
  const rows = async () => readXlsx(new Uint8Array(await (await p.get("/api/renewals?as=xlsx")).arrayBuffer()))[0]!.rows, line = async (c: string) => (await rows()).find((r) => r[2] === c)!, head = (await rows())[0]!; expect((await line("Ana"))[head.indexOf("Filed change")]).toBe("1 not read yet"); expect((await line("Bo"))[head.indexOf("Carriers that filed less, or nothing")] ?? "").toBe("");
  // The page links to the very filing.
  const page = (await p.ok("GET", `/api/lists/${a.waiting[0]!.report}`)).filings as { id: string; company: string; line: string }[]; expect(page.map((f) => f.id)).toContain(a.waiting[0]!.id);
  // Switched off, left out for one policy, or filled in: each one ends the wait.
  const unclear = page.find((f) => f.line === "other")!; await p.ok("PATCH", `/api/filings/${unclear.id}`, { off: true }); expect((await one(p, "B")).f).toMatchObject({ advice: "call" }); expect((await one(p, "B")).f.why).toContain("still needs a person");
  await p.ok("PATCH", `/api/renewals/${a.p.id}`, { skip: { filing: a.waiting[0]!.id, on: true } }); expect((await one(p, "A")).f.advice).toBe("leave"); await p.ok("PATCH", `/api/renewals/${a.p.id}`, { skip: { filing: a.waiting[0]!.id, on: false } });
  await p.ok("PATCH", `/api/filings/${a.waiting[0]!.id}`, { line: "home", pct: 4, renew: day(-10), fresh: "" }); expect((await one(p, "A")).f.advice).toBe("leave"); expect((await one(p, "B")).f).toMatchObject({ advice: "shop", why: `${NINE} has filed at least 5 points less.` });
});

test("a carrier with nothing listed is never said to have filed less", async () => {
  const p = await signUp(); await notice(p, "Nine Elms Insurance Company", "home", 20); await notice(p, "Copper Kettle Casualty Company", "auto", 3);
  await book(p, [["Ana", "A", "Nine Elms Insurance Company", "Home", day(30), 1000, "OK", 12], ["Bo", "B", "Copper Kettle Casualty Company", "Home", day(30), 1000, "OK", 12]]);
  expect((await one(p, "A")).f).toMatchObject({ advice: "shop", why: "Copper Kettle Casualty Company has no change listed, so a quote there may help." }); expect((await one(p, "B")).f.why).toContain("don't say how far they run");
});

test("a list for one line says nothing about the others, and an old list says where it ends", async () => {
  const p = await signUp(); await p.ok("POST", "/api/lists", upload("ok.pdf", await oklahoma("Homeowners", [day(-200), day(-5)], [{ company: "Nine Elms Insurance Company", number: "ELMS-900300001", fresh: day(-400), renew: day(-390), pct: 18.4 }])));
  await book(p, [["Ana", "A", "Nine Elms Insurance Company", "Home", day(30), 1000, "OK", 12], ["Bo", "B", "Nine Elms Insurance Company", "Auto", day(30), 1000, "OK", 12]]);
  const a = await one(p, "A"); expect(a.f.advice).toBe("leave"); expect(a.f.why).toMatch(/^No rise is listed for this renewal, but the list ends on .+, before this renewal\.$/); expect((await one(p, "B")).f).toMatchObject({ advice: "unknown", why: "No list for this line and state yet." }); expect(await letter(p, a)).toContain("In the state's list up to");
});

test("changes under 1 are not saved until somebody says what they mean, and two rows with one number both stay", async () => {
  const p = await signUp(), rows = [["Nine Elms Insurance Company", "Home", day(-10), "0.125"], ["Nine Elms Insurance Company", "Home", day(-10), "0.02"]], no = await sheet(p, rows); expect(no.status).toBe(400); expect((await no.json()).error).toContain("0.125"); expect((await p.ok("GET", "/api/lists")).lists).toHaveLength(0);
  expect((await sheet(p, rows, { scale: "part" })).status).toBe(200); await book(p, [["Ana", "A", "Nine Elms Insurance Company", "Home", day(30), 1000, "OK", 12]]); expect((await one(p, "A")).f.range).toEqual({ low: 2, high: 12.5 });
  expect(await (await sheet(p, rows, { scale: "part" })).json()).toMatchObject({ filings: 2, fresh: 0 }); expect((await one(p, "A")).own).toHaveLength(2);
});

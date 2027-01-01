import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import Database from "better-sqlite3";
import { expect, test } from "vitest";
import { addDays } from "@/product/words";
import { db } from "@/server/db";
import { DEFAULT_ZONE } from "@/server/zone";
import { join, type Person, signUp, upload } from "./helpers";
import { oklahoma } from "./papers";

const HEAD = ["Client", "Policy", "Carrier", "Line", "Renews", "Premium", "State", "Term"], columns = { client: 0, number: 1, carrier: 2, line: 3, renews: 4, premium: 5, state: 6, term: 7 }, day = (n: number) => addDays(new Date().toLocaleDateString("en-CA", { timeZone: DEFAULT_ZONE }), n), NINE = "Nine Elms Insurance Company", KETTLE = "Copper Kettle Casualty Company";
const book = (p: Person, rows: (string | number)[][]) => p.ok("POST", "/api/book", { name: "book.csv", columns, rows: [HEAD, ...rows.map((r) => r.map(String))] });
const row = (client: string, number: string, more: { carrier?: string; line?: string; renews?: string; premium?: number } = {}) => [client, number, more.carrier ?? NINE, more.line ?? "Home", more.renews ?? day(20), more.premium ?? 1000, "OK", 12];
const idOf = (p: Person, number: string) => (db().prepare("select id from policy where workspace_id = ? and number = ? order by renews").get(p.ws, number) as { id: string }).id;
const notice = async (p: Person, line: string, pct = 20, renew = day(-10), company = NINE) => (await p.ok("POST", "/api/lists/notice", { state: "OK", company, line, pct, renew })).report.id as string;
const close = (p: Person, id: string, g: object = { outcome: "kept", premium: "1100" }) => p.ok("PUT", `/api/renewals/${id}/end`, g), undo = (p: Person, id: string) => close(p, id, { outcome: null });
const log = (p: Person, action: string) => db().prepare("select subject, before, after from audit where workspace_id = ? and action = ? order by id").all(p.ws, action);
const refused = async (p: Person, url: string, why: RegExp) => { const r = await p.call("DELETE", url), { error } = await r.json(); expect([url, r.status]).toEqual([url, 403]); expect(error).toMatch(why); expect(error).toMatch(/Only an owner can delete it\. Ask person\d+\.$/); };

test("a closed renewal is deleted by an owner only, also after the end was taken back", async () => {
  const o = await signUp(), m = await join(o); await book(o, [row("Ana", "A1"), row("Bo", "B1")]); const a = idOf(o, "A1");
  await m.ok("DELETE", `/api/renewals/${idOf(o, "B1")}`);
  await close(m, a); await refused(m, `/api/renewals/${a}`, /^This renewal was closed\./); await undo(m, a); await refused(m, `/api/renewals/${a}`, /^This renewal was closed\./);
  await o.ok("DELETE", `/api/renewals/${a}`); expect(log(o, "renewal.deleted")).toHaveLength(2);
});

test("a renewal that the next list closed is kept the same way", async () => {
  const o = await signUp(), m = await join(o); await book(o, [row("Ana", "K1", { renews: day(-340) })]); await book(o, [row("Ana", "K1", { renews: day(25), premium: 1200 })]);
  const first = idOf(o, "K1"); await refused(m, `/api/renewals/${first}`, /closed/); await undo(m, first); expect(log(o, "renewal.unended")).toEqual([{ subject: "Ana, K1", before: "Stayed with the carrier, new premium $1,200, read from the next renewal list", after: null }]);
});

test("the history keeps the ending, the new premium and the new carrier", async () => {
  const p = await signUp(); await book(p, [row("Ana", "A1")]); const id = idOf(p, "A1");
  await close(p, id, { outcome: "moved", premium: "890.5", to: "Copper Kettle" }); await close(p, id, { outcome: "left" }); await undo(p, id); await undo(p, id);
  expect(log(p, "renewal.moved")).toEqual([{ subject: "Ana, A1", before: "Premium $1,000", after: "Moved to Copper Kettle, new premium $890.50" }]);
  expect(log(p, "renewal.left")).toEqual([{ subject: "Ana, A1", before: "Moved to Copper Kettle, new premium $890.50", after: "Left the agency, no new premium noted" }]);
  expect(log(p, "renewal.unended")).toEqual([{ subject: "Ana, A1", before: "Left the agency, no new premium noted", after: null }]);
  // A list loaded again can change a closed renewal. What it said before is kept too, and the same list adds no line.
  await close(p, id); await book(p, [row("Ana", "A1")]); expect(log(p, "renewal.changed")).toEqual([]); await book(p, [row("Ana", "A1", { premium: 950 })]);
  expect(log(p, "renewal.changed")).toEqual([{ subject: "Ana, A1", before: "Ana, home, OK, $1,000 for 12 months", after: "Ana, home, OK, $950 for 12 months" }]);
});

test("a rate list that a closed renewal was judged on is deleted by an owner only", async () => {
  const o = await signUp(), m = await join(o), home = await notice(o, "home"), auto = await notice(o, "auto"), late = await notice(o, "home", 9, day(200)), rival = await notice(o, "home", 2, day(-10), KETTLE);
  await book(o, [row("Ana", "A1"), row("Bo", "B1", { line: "Auto" }), row("Cy", "C1", { carrier: KETTLE })]); await close(m, idOf(o, "A1"));
  await new Promise((r) => setTimeout(r, 5)); const after = await notice(m, "home", 5, day(-5)); // added when the renewal was closed already
  await refused(m, `/api/lists/${home}`, /^1 closed renewal was judged on this list\./); await refused(m, `/api/lists/${rival}`, /judged/);
  for (const id of [auto, late, after]) await m.ok("DELETE", `/api/lists/${id}`);
  await undo(m, idOf(o, "A1")); await refused(m, `/api/lists/${home}`, /judged/); expect((await o.ok("GET", "/api/lists")).lists.map((l: { id: string }) => l.id).sort()).toEqual([home, rival].sort());
  await o.ok("DELETE", `/api/lists/${home}`); expect((await m.call("DELETE", `/api/lists/${home}`)).status).toBe(404);
});

test("a list that showed no change for a closed renewal is kept too", async () => {
  const o = await signUp(), m = await join(o), add = async (to: number, number: string) => (await o.ok("POST", "/api/lists", upload(`${number}.pdf`, await oklahoma("Homeowners", [day(-200), day(to)], [{ company: "NINE ELMS INSURANCE COMPANY", number, fresh: day(300), renew: day(300), pct: 4 }])))).report.id as string, older = await add(-90, "ELMS-900300001"), newer = await add(-5, "ELMS-900300002");
  await book(o, [row("Ana", "A1")]); await close(m, idOf(o, "A1")); await refused(m, `/api/lists/${newer}`, /judged/); await m.ok("DELETE", `/api/lists/${older}`);
});

test("an older database marks what is closed now and what was opened again", async () => {
  const o = await signUp(); await book(o, [row("Ana", "A1"), row("Bo", "B1"), row("Cy", "C1"), row("Di", "XB1")]); await close(o, idOf(o, "A1")); await close(o, idOf(o, "B1")); await undo(o, idOf(o, "B1"));
  const dir = mkdtempSync(path(tmpdir(), "older-")), to = path(dir, "app.db");
  try {
    await db().backup(to); const old = new Database(to); old.exec("drop trigger policy_finished; drop trigger policy_added_finished; alter table policy drop column finished_at;");
    const rows = () => (old.prepare("select * from policy order by id").all() as Record<string, unknown>[]).map(({ finished_at: _, ...r }) => r), before = rows(); old.exec(readFileSync("migrations/0101_finished.sql", "utf8")); expect(rows()).toEqual(before);
    expect(old.prepare("select number, finished_at is not null f from policy where workspace_id = ? order by number").all(o.ws)).toEqual([{ number: "A1", f: 1 }, { number: "B1", f: 1 }, { number: "C1", f: 0 }, { number: "XB1", f: 0 }]); old.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

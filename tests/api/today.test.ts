import { PDFDocument } from "pdf-lib";
import { afterEach, expect, test, vi } from "vitest";
import { addDays } from "@/product/words";
import { usage } from "@/server/plans";
import { type Person, signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
const clock = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const zone = (p: Person, name: string) => p.ok("PUT", "/api/workspace/zone", { zone: name });
const columns = { client: 0, number: 1, carrier: 2, line: 3, renews: 4, premium: 5 };
const add = (p: Person, rows: [string, string][]) => p.ok("POST", "/api/book", { name: "a.csv", columns, rows: [["Client", "Policy", "Carrier", "Line", "Renews", "Premium"], ...rows.map(([n, d]) => ["Ana Ruiz", n, "Nine Elms", "Home", d, "900"])] });
type Row = { days: number; p: { id: string; number: string; renews: string } };
const rows = async (p: Person): Promise<Row[]> => (await p.ok("GET", "/api/renewals")).renewals;

// At first the day in UTC is one ahead. The second is later than midnight in Chicago, whose day was everybody's before, and in the last one UTC is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14", "January 14, 2027"], ["America/Los_Angeles", "2027-01-15T07:00:00Z", "2027-01-14", "January 14, 2027"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15", "January 15, 2027"]])("%s: days left, the count of renewals and the letter go by the day there", async (name, now, day, long) => {
  clock(now); const p = await signUp(); await zone(p, name);
  await add(p, [["A1", addDays(day, 10)], ["A2", day], ["A3", addDays(day, -31)], ["A4", addDays(day, -32)]]);
  const all = await rows(p); expect(Object.fromEntries(all.map((r) => [r.p.number, r.days]))).toEqual({ A1: 10, A2: 0, A3: -31, A4: -32 });
  expect(usage(p.ws).find((u) => u.name === "renewals")!.used, "what ended more than 31 days ago does not count").toBe(3);

  const drawn: string[] = [], { PDFPage } = await import("pdf-lib"), draw = PDFPage.prototype.drawText; vi.spyOn(PDFPage.prototype, "drawText").mockImplementation(function (this: import("pdf-lib").PDFPage, text, o) { drawn.push(text); return draw.call(this, text, o); });
  const r = await p.post(`/api/renewals/${all[0]!.p.id}/letter`, { text: "A letter that is long enough to send." }); expect(r.status).toBe(200); expect((await PDFDocument.load(await r.arrayBuffer())).getPageCount()).toBe(1);
  expect(drawn).toContain(long);

  await zone(p, name === "Asia/Tokyo" ? "America/New_York" : "Asia/Tokyo"); expect((await rows(p)).map((x) => x.p.renews).sort(), "a new zone moves no saved day").toEqual(all.map((x) => x.p.renews).sort());
});

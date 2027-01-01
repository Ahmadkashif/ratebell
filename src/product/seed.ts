import type { LineOf } from "../engine/filings.ts";
import { record } from "../server/audit.ts";
import type { Scoped } from "../server/scoped.ts";
import { DEFAULT_ZONE, today } from "../server/zone.ts";
import { addBook, addCarrier, board, changeSetup, type Desk, end, linkCarrier, linked, putList, work } from "./desk.ts";
import { addDays, csv } from "./words.ts";

// Every insurer, client, filing and price in this file is made up.
const LARK = "LARKSPUR LANE MUTUAL INSURANCE COMPANY", KETTLE = "COPPER KETTLE CASUALTY COMPANY", ELMS = "NINE ELMS INSURANCE COMPANY", PAPER = "PAPER LANTERN PROPERTY INSURANCE COMPANY", PAPER2 = "PAPER LANTERN INDEMNITY COMPANY";
/** company, line, days from today that renewals start, percent, filing number */
type Change = [string, LineOf, number, number, string];
const CHANGES: Change[] = [
  [LARK, "home", -12, 18.4, "LARK-900100121"], [LARK, "auto", -40, 3.2, "LARK-900100140"], [LARK, "umbrella", 5, 12, "LARK-900100152"],
  [KETTLE, "home", -70, 6.1, "KETL-900200310"], [KETTLE, "auto", -5, 13.5, "KETL-900200324"], [KETTLE, "mobile", 10, 21, "KETL-900200331"],
  [ELMS, "home", -25, 4, "ELMS-900300415"], [ELMS, "auto", -90, -2.5, "ELMS-900300402"], [ELMS, "dwelling", -8, 11.8, "ELMS-900300433"],
  [PAPER, "home", -20, 9.5, "PAPR-900400518"], [PAPER2, "home", -20, 27.3, "PAPR-900400519"], [PAPER2, "auto", -30, 5, "PAPR-900400527"], [PAPER, "dwelling", -45, 2, "PAPR-900400530"],
];
const OLDER: Change[] = [[LARK, "home", -330, 9, "LARK-900100044"], [KETTLE, "auto", -300, 7.5, "KETL-900200207"], [ELMS, "home", -340, 12.2, "ELMS-900300318"]];
const PEOPLE = "Alma Reyes,Ben Okafor,Carol Lindqvist,Dana Whitfield,Elio Marsh,Faye Tran,Gus Harmon,Hana Petrov,Ivan Delacroix,June Abbott,Kofi Mensah,Lena Strand,Milo Barnes,Nora Quist,Omar Haddad,Pia Lund,Quinn Sayer,Rosa Imani,Sam Tillery,Tess Varga,Uma Desai,Vic Romano,Wen Zhao,Xavier Pike,Yara Holt,Zeke Moss,Abby Crane,Bo Larkin,Cleo Frost,Dev Anand,Edie Voss,Finn Mercer".split(",");
type Row = [number, string, string, number, number]; // days to renewal, carrier as the agency writes it, line, premium, term
const ROWS: Row[] = [
  [9, "Larkspur Lane Mut", "Home", 3140, 12], [13, "Copper Kettle", "Auto", 1290, 6], [16, "Larkspur Lane Mut", "Home", 2480, 12], [21, "Nine Elms Ins. Co.", "Dwelling fire", 1720, 12], [24, "Copper Kettle", "Mobile home", 1180, 12], [27, "Larkspur Lane Mut", "Home", 4260, 12],
  [31, "Copper Kettle", "Auto", 2210, 6], [34, "Nine Elms Ins. Co.", "Home", 1980, 12], [38, "Larkspur Lane Mut", "Umbrella", 310, 12], [41, "Larkspur Lane Mut", "Home", 1890, 12], [45, "Paper Lantern", "Home", 2750, 12], [47, "Copper Kettle", "Auto", 1640, 12], [52, "Larkspur Lane Mut", "Auto", 1520, 6], [56, "Larkspur Lane Mut", "Home", 5120, 12],
  [60, "Nine Elms Ins. Co.", "Auto", 1330, 6], [63, "Copper Kettle", "Home", 2040, 12], [66, "Copper Kettle", "Auto", 1875, 12], [71, "Larkspur Lane Mut", "Home", 2690, 12], [75, "Nine Elms Ins. Co.", "Dwelling fire", 990, 12], [82, "Larkspur Lane Mut", "Home", 3380, 12], [88, "Paper Lantern", "Home", 2210, 12], [104, "Larkspur Lane Mut", "Home", 2970, 12], [131, "Copper Kettle", "Auto", 1430, 12], [160, "Nine Elms Ins. Co.", "Home", 2610, 12],
  [-4, "Larkspur Lane Mut", "Home", 2860, 12], [-2, "Copper Kettle", "Auto", 1710, 6],
];
const DONE: [Row, "kept" | "moved" | "left", number | null][] = [[[-48, "Copper Kettle", "Auto", 1480, 12], "kept", 1590], [[-60, "Nine Elms Ins. Co.", "Home", 2120, 12], "kept", 2395], [[-75, "Larkspur Lane Mut", "Home", 3010, 12], "moved", 2890], [[-90, "Larkspur Lane Mut", "Home", 1960, 12], "kept", 2105], [[-101, "Copper Kettle", "Auto", 2020, 12], "kept", 2140], [[-120, "Nine Elms Ins. Co.", "Home", 1870, 12], "left", null]];
const HEAD = ["Insured", "Policy no.", "Carrier", "Line", "Renewal date", "Annual premium", "Term", "Email", "CSR"], COLUMNS = { client: 0, number: 1, carrier: 2, line: 3, renews: 4, premium: 5, term: 6, contact: 7, handler: 8 };
const us = (d: string) => `${d.slice(5, 7)}/${d.slice(8)}/${d.slice(0, 4)}`;
const line = (r: Row, i: number, code: string, day: string): string[] => { const who = PEOPLE[i % PEOPLE.length]!; return [who, `${code}-${70210 + i * 37}`, r[1], r[2], us(addDays(day, r[0])), String(r[3]), String(r[4]), `${who.toLowerCase().replace(" ", ".")}@example.com`, i % 2 ? "Robin" : "Sasha"]; };

const FILES: Record<string, (day: string) => string> = {
  "sample-renewals.csv": (day) => csv([HEAD, ...ROWS.slice(0, 18).map((r, i) => line(r, i + 8, "S", day))]),
  "sample-rate-changes.csv": (day) => csv([["Company", "Line", "New business", "Renewals", "Change", "Filing number"], ...CHANGES.map(([c, l, d, p, n]) => [c, l === "home" ? "Homeowners" : l === "auto" ? "Private passenger auto" : l === "dwelling" ? "Dwelling fire" : l === "mobile" ? "Mobile home" : "Personal umbrella", us(addDays(day, d - 30)), us(addDays(day, d)), `${p}%`, n])]),
};
/** These files are the same for everyone and belong to no workspace, so their dates go by our default zone. */
export const sampleFile = (name: string): string | null => (Object.hasOwn(FILES, name) ? FILES[name]!(new Date().toLocaleDateString("en-CA", { timeZone: DEFAULT_ZONE })) : null);

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. */
export async function seedSample({ id, data }: { id: string; data: Scoped }) {
  const as = (userName: string): Desk => ({ id, userId: null, userName, data, record: (...a) => record({ workspaceId: id, userId: null, userName }, ...a) }), ws = as("Sample Owner"), robin = as("Robin (sample)"), day = today({ id });
  changeSetup(ws, { state: "OK", rise: 10, gap: 5, ahead: 90, per_week: 5, phone: "405-555-0142" });
  const filing = ([company, l, d, pct, number]: Change) => ({ company, also: [], number, line: l, fresh: addDays(day, d - 30), renew: addDays(day, d), pct, note: "" }), all: LineOf[] = ["home", "auto", "dwelling", "mobile", "umbrella"], meta = { state: "OK", kind: "table" as const, fileId: null, odd: [], lines: all };
  putList(ws, { ...meta, name: "Sample rate list, last year (made up)", from: addDays(day, -480), to: addDays(day, -120) }, OLDER.map(filing));
  putList(ws, { ...meta, name: "Sample rate list, this year (made up)", from: addDays(day, -119), to: addDays(day, -6) }, [...CHANGES.map(filing), { ...filing([KETTLE, "other", 120, 14, "KETL-900200340"]), note: "The company files revised base rates for its Classic Vehicle program, with an overall increase of 14%." }]);
  await addBook(ws, { name: "Sample renewal list.csv", rows: [HEAD, ...ROWS.map((r, i) => line(r, i, "R", day)), ...DONE.map(([r], i) => line(r, i + 26, "D", day))], columns: COLUMNS });
  for (const c of linked(ws)) if (c.name === "Larkspur Lane Mut") linkCarrier(ws, c.id, { legal: [LARK] }); else if (c.name === "Copper Kettle") linkCarrier(ws, c.id, { legal: [KETTLE] });
  addCarrier(ws, { name: "Paper Lantern Indemnity Co.", state: "OK", line: "auto" });
  const at = (days: number, name: string) => board(ws, day).find((r) => r.days === days && r.carrier === name)!.p.id;
  work(robin, at(-4, "Larkspur Lane Mut"), { choice: "shop", note: "Asked two carriers on Monday." }); work(robin, at(-2, "Copper Kettle"), { choice: "call" }); work(robin, at(9, "Larkspur Lane Mut"), { choice: "shop", note: "Nine Elms needs the age of the roof." }); work(ws, at(13, "Copper Kettle"), { choice: "call", note: "Left a message." });
  for (const [[d, name], how, now] of DONE) { const p = at(d, name); if (how !== "left") work(robin, p, { choice: how === "moved" ? "shop" : "call" }); end(robin, p, { outcome: how, premium: now ?? "", to: how === "moved" ? "Nine Elms Ins. Co." : "" }); }
}

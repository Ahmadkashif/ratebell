/** Reads rate changes from a spreadsheet, for states whose list we can't read as it is. */
import { dateIn, lineIn, STATES } from "./book.ts";
import type { Filing } from "./filings.ts";
export const RATE_FIELDS = { company: "Company", line: "Line", renew: "First renewal date", pct: "Change, in percent", fresh: "First date for new customers", number: "Filing number" } as const;
export type RateField = keyof typeof RATE_FIELDS; export type RateColumns = Partial<Record<RateField, number>>;
export const RATE_NEEDED: RateField[] = ["company", "line", "renew", "pct"];
const HEAD: [RateField, RegExp][] = [["fresh", /new (?:business|customer)|\bnew\b(?!.*renew)/i], ["renew", /renew|effective/i], ["pct", /%|percent|change|impact|rate/i], ["number", /filing|serff|tracking|number/i], ["line", /line|product|type|coverage/i], ["company", /company|carrier|insurer|name/i]];
export function guessRates(head: string[]): RateColumns { const c: RateColumns = {}, used = new Set<number>(); for (const [f, re] of HEAD) { const i = head.findIndex((h, n) => !used.has(n) && re.test(h.trim())); if (i >= 0) { c[f] = i; used.add(i); } } return c; }
/** "+12.5%", "12.5", "(3.1%)" and "-3.1 %". Over 200 percent is most likely a slip. */
export function percentIn(s: string): number | null { const t = s.trim().replace(/^'/, ""), m = /^(\()?([-+\u2212]?)\s*(\d*\.?\d+)\s*%?\s*(\))?$/.exec(t); if (!m || !!m[1] !== !!m[4] || +m[3]! > 200) return null; const n = Math.round(+m[3]! * 1e4) / 1e4; return (m[1] || m[2] === "-" || m[2] === "\u2212" ? -n : n) || 0; }
/** What a bare 0.125 stands for: "percent" is 0.125%, "part" is 12.5%. */
export type Scale = "percent" | "part";
export type RateRead = { filings: Filing[]; bad: { row: number; why: string }[]; /** A change such as "0.125" when nobody can tell what it stands for. Ask before saving. */ ask: string | null };
export function readRates(rows: string[][], columns: RateColumns, scale?: Scale): RateRead {
  const filings: Filing[] = [], bad: RateRead["bad"] = [], body = rows.slice(1), cell = (r: string[], f: RateField) => (columns[f] == null ? "" : (r[columns[f]!] ?? "").trim());
  const bare = body.map((r) => cell(r, "pct")).filter((s) => !s.includes("%") && percentIn(s)), ask = bare.length && bare.every((s) => Math.abs(percentIn(s)!) <= 1) ? bare[0]! : null;
  const change = (s: string) => { const n = percentIn(s); return n && ask && scale === "part" && !s.includes("%") ? Math.round(Number(s.replace(/[^\d.]/g, "")) * 1e6) / 1e4 * Math.sign(n) : n; };
  body.forEach((r, i) => {
    const at = (f: RateField) => cell(r, f), no = (why: string) => bad.push({ row: i + 2, why }), company = at("company"), line = lineIn(at("line")), renew = dateIn(at("renew")), pct = change(at("pct"));
    if (!company) return no("No company name."); if (line === "other" && at("line")) return no("Not a personal line we know.");
    if ([line !== "other", renew !== null, pct !== null].filter(Boolean).length < 2) return no("Two of the line, the renewal date and the change can't be read.");
    // One thing missing still tells us that this company filed something. It waits for a person, so its renewals don't look safe.
    const note = line === "other" ? "The spreadsheet has no line in this row." : pct === null ? `The spreadsheet gives the change as "${at("pct").slice(0, 80)}".` : !renew ? `The spreadsheet gives the renewal date as "${at("renew").slice(0, 80)}".` : "";
    filings.push({ company, also: [], number: at("number") || `No number, ${renew ?? `row ${i + 2}`}`, line, fresh: at("fresh") ? dateIn(at("fresh")) : renew, renew, pct, note });
  });
  // Not one readable change or date means that the wrong column was chosen.
  for (const [f, why] of [["pct", "The change can't be read as a percentage."], ["renew", "The renewal date can't be read."], ["line", "No line."]] as const) if (filings.length && filings.every((x) => (f === "line" ? x.line === "other" : x[f] === null))) return { filings: [], bad: [{ row: 2, why }], ask: null };
  return { filings, bad, ask };
}
/** Where each state's list is and how we take it in. Only a state whose own file we have read is called "pdf". */
export const SOURCES: Record<string, { how: "pdf"; what: string; page: string }> = {
  MS: { how: "pdf", what: "Property/Casualty Rate Filing Bulletin, monthly", page: "https://www.mid.ms.gov/mississippi-insurance-department/companies/property-casualty-company/property-and-casualty-monthly-filing-bulletin-archives/" },
  OK: { how: "pdf", what: "SERFF State Rate Change Report, one for home and one for auto", page: "https://www.oid.ok.gov/property-and-casualty-rate-changes/" },
};
export const stateName = (s: string) => STATES[s] ?? s;

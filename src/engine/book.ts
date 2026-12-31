/** Reads an agency's renewal list from CSV or Excel. Guesses which column is which; the person can change every guess. */
import { day, type LineOf } from "./filings.ts";
export const FIELDS = { client: "Client", number: "Policy number", carrier: "Carrier", line: "Line", state: "State", renews: "Renewal date", premium: "Premium", term: "Term, in months", contact: "Email or phone", handler: "Account manager" } as const;
export type Field = keyof typeof FIELDS; export const NEEDED: Field[] = ["client", "number", "carrier", "line", "renews", "premium"];
export type Columns = Partial<Record<Field, number>>;
export type Policy = { client: string; number: string; carrier: string; line: LineOf; state: string; renews: string; premium: number; term: number; contact: string; handler: string };
const HEAD: [Field, RegExp][] = [
  ["renews", /renew|expir|x-?date|^exp\b|next term/i], ["number", /pol(?:icy)?\s*(?:no|num|nbr|#|id)|^policy$/i], ["premium", /prem|annualized|written amount/i], ["carrier", /carrier|company|insurer|writing|market/i], ["line", /line|^lob$|coverage|policy type|^type$/i], ["state", /state|^st$/i],
  ["term", /term|months/i], ["contact", /e-?mail|phone|mobile/i], ["handler", /csr|manager|producer|agent|handler|rep\b/i], ["client", /client|insured|customer|account|name/i],
];
export function guessColumns(head: string[]): Columns { const c: Columns = {}, used = new Set<number>(); for (const [f, re] of HEAD) { const i = head.findIndex((h, n) => !used.has(n) && re.test(h.trim())); if (i >= 0) { c[f] = i; used.add(i); } } return c; }

export const STATES: Record<string, string> = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };
export const stateOf = (s: string): string | null => { const t = s.trim().toUpperCase(); return STATES[t] ? t : (Object.entries(STATES).find(([, n]) => n.toUpperCase() === t)?.[0] ?? null); };
/** A person's own word for a line. "Auto" alone is personal auto here, because this is a personal-lines list. */
export function lineIn(s: string): LineOf {
  const t = s.trim(); if (/commercial|business|\bBAUT|\bBOP\b|general liab|worker/i.test(t)) return "other";
  if (/umbrella|\bPUMBR|\bPUP\b|excess/i.test(t)) return "umbrella"; if (/mobile|manufactured|\bMHOME/i.test(t)) return "mobile"; if (/dwelling|landlord|\bDFIRE|\bDP-?[123]?\b|rental/i.test(t)) return "dwelling";
  if (/home|condo|renter|tenant|\bHO-?\d?\b|unit.?owner/i.test(t)) return "home"; if (/auto|\bPPA\b|vehicle|\bcar\b/i.test(t)) return "auto"; return "other";
}
export function dateIn(s: string): string | null {
  const t = s.trim().replace(/[ T]\d{1,2}:\d\d.*$/, ""), short = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/.exec(t), iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (short) return day(`${short[1]}/${short[2]}/${short[3]!.length === 2 ? `20${short[3]}` : short[3]}`); if (iso) return day(`${iso[2]}/${iso[3]}/${iso[1]}`);
  // Excel counts days from 1899-12-30.
  if (/^\d{5}(?:\.\d+)?$/.test(t) && +t > 36_000 && +t < 60_000) return new Date(Date.UTC(1899, 11, 30 + Math.floor(+t))).toISOString().slice(0, 10); return null;
}
export const moneyIn = (s: string): number | null => { const t = s.replace(/[$,\s]/g, ""); return /^\d+(?:\.\d+)?$/.test(t) && +t > 0 ? Math.round(+t * 100) / 100 : null; };

export type Bad = { row: number; why: string; text: string };
export function readBook(rows: string[][], columns: Columns, home: string, from = 1): { good: Policy[]; bad: Bad[] } {
  const good: Policy[] = [], bad: Bad[] = [], seen = new Set<string>();
  rows.slice(from).forEach((r, i) => {
    const at = (f: Field) => (columns[f] == null ? "" : (r[columns[f]!] ?? "").trim()), no = (why: string) => bad.push({ row: i + from + 1, why, text: r.join(", ").slice(0, 160) });
    const client = at("client"), number = at("number"), carrier = at("carrier"), renews = dateIn(at("renews")), premium = moneyIn(at("premium")), line = lineIn(at("line")), state = at("state") ? stateOf(at("state")) : home, months = /\d+/.exec(at("term"));
    if (!client) return no("No client name."); if (!number) return no("No policy number."); if (!carrier) return no("No carrier."); if (!renews) return no("The renewal date can't be read."); if (premium === null) return no("The premium can't be read."); if (line === "other") return no("Not a personal line we know."); if (!state) return no("The state can't be read.");
    const id = `${number}|${renews}`; if (seen.has(id)) return no("The same policy and date is on the list twice."); seen.add(id);
    good.push({ client, number, carrier, line, state, renews, premium, term: months && [6, 12].includes(+months[0]) ? +months[0] : 12, contact: at("contact"), handler: at("handler") });
  });
  return { good, bad };
}

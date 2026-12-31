/** What a carrier's filed changes mean for one renewal. A filed change is an average over all of a carrier's customers, so every answer here is a reason to look, never a price. */
import { type Filing, type LineOf, oddDates } from "./filings.ts";
export const back = (d: string, months: number): string => { const [y, m, n] = d.split("-").map(Number) as [number, number, number], last = new Date(Date.UTC(y, m - months, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 - months, Math.min(n, last))).toISOString().slice(0, 10); };
export type Range = { low: number; high: number };
const round = (n: number) => Math.round(n * 100) / 100 || 0;

/** Filed changes that first touch this renewal: after the last renewal, up to and on this one. */
export const touching = <F extends Pick<Filing, "renew" | "fresh">>(filings: F[], renews: string, term: number, by: "renew" | "fresh" = "renew"): F[] => { const from = back(renews, term); return filings.filter((f) => f[by] && f[by]! > from && f[by]! <= renews); };

/**
 * One filing gives one number. Several may be for different programs, or may follow one another, and the lists don't say which.
 * So the answer is a range: from the smallest single change to all the dates added up.
 */
export function rangeOf(filings: Pick<Filing, "pct" | "renew" | "fresh">[], by: "renew" | "fresh" = "renew"): Range {
  const real = filings.filter((f) => f.pct), dates = new Map<string, number[]>(); for (const f of real) { const d = f[by] ?? ""; dates.set(d, [...(dates.get(d) ?? []), f.pct!]); }
  if (!dates.size) return { low: 0, high: 0 };
  const chain = (pick: (...n: number[]) => number) => ([...dates.values()].reduce((n, l) => n * (1 + pick(...l) / 100), 1) - 1) * 100, singles = real.map((f) => f.pct!);
  return { low: round(Math.min(...singles, chain(Math.min))), high: round(Math.max(...singles, chain(Math.max))) };
}
export type Rule = { /** A rise from this many percent is worth acting on. */ rise: number; /** Another carrier must have filed at least this many points less. */ gap: number };
export const RULE: Rule = { rise: 10, gap: 5 };
export type Rival = Range & { name: string; /** At least one filing with a figure. */ listed: boolean; /** A filing we could not read may touch this renewal, so we can't say that this carrier filed less. */ unread: boolean };
export type Advice = "shop" | "call" | "check" | "leave" | "unknown";
export type Forecast = { range: Range; dollars: Range; rivals: Rival[]; advice: Advice; why: string };
export const pct = (n: number) => `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${Math.abs(Math.round(n * 10) / 10)}%`;
export const rangeWords = (r: Range) => (r.low === r.high ? pct(r.low) : `${pct(r.low)} to ${pct(r.high)}`);

/** Filings that wait for a person and may be about this renewal. Without a date we can trust, any renewal may be meant. A change of 0% changes nothing. */
export const mayTouch = <F extends Pick<Filing, "renew" | "fresh" | "pct">>(waiting: F[], renews: string, term: number, by: "renew" | "fresh" = "renew"): F[] => { const from = back(renews, term); return waiting.filter((f) => { const d = f[by] ?? (by === "fresh" ? f.renew : null); return f.pct !== 0 && (!d || oddDates(f) || (d > from && d <= renews)); }); };
const waitWords = (w: Filing[]) => (w.length > 1 ? `${w.length} filings for this carrier still need a person to read them` : `A filing for this carrier ${w[0]!.line === "other" ? "doesn't say clearly which line it is for" : w[0]!.pct === null ? "has no figure we could read" : !w[0]!.renew ? "has no renewal date" : "has dates that look like a slip"}`);
const dayWords = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export type Other = { name: string; filings: Filing[]; /** Filings for this carrier that wait for a person. */ waiting?: Filing[] };
/** "own" is null when we can't tell: no list for this line and state (hasList is false), or nobody said which company the carrier is. "listTo" is the last day the lists cover, if they say. */
export function forecast(p: { renews: string; term: number; premium: number }, own: Filing[] | null, others: Other[], listTo: string | null, { rule = RULE, waiting = [], hasList = true }: { rule?: Rule; waiting?: Filing[]; hasList?: boolean } = {}): Forecast {
  const none = { low: 0, high: 0 };
  if (!own || !hasList) return { range: none, dollars: none, rivals: [], advice: "unknown", why: hasList ? "Say which company in the state's list this carrier is." : "No list for this line and state yet." };
  const range = rangeOf(touching(own, p.renews, p.term)), dollars = { low: Math.round((p.premium * range.low) / 100), high: Math.round((p.premium * range.high) / 100) }, unread = mayTouch(waiting, p.renews, p.term);
  const rivals = others.map((o): Rival => { const t = touching(o.filings.map((f) => ({ ...f, fresh: f.fresh ?? f.renew })), p.renews, p.term, "fresh"); return { name: o.name, listed: t.some((f) => f.pct !== null), unread: mayTouch(o.waiting ?? [], p.renews, p.term, "fresh").length > 0, ...rangeOf(t, "fresh") }; }).sort((a, b) => Number(a.unread) - Number(b.unread) || a.high - b.high || Number(b.listed) - Number(a.listed) || a.name.localeCompare(b.name));
  const said = (advice: Advice, why: string): Forecast => ({ range, dollars, rivals, advice, why });
  if (unread.length) return said("check", `${waitWords(unread)}. Look at ${unread.length > 1 ? "them" : "it"} first.${range.high || range.low ? ` What we could read comes to ${rangeWords(range)}.` : ""}`);
  // "Nothing listed" is only as good as the list, so the same sentence says how far it goes.
  const upTo = listTo === null ? ", but your lists don't say how far they run." : listTo < p.renews ? `, but the list ends on ${dayWords(listTo)}, before this renewal.` : `. The list runs to ${dayWords(listTo)}.`;
  if (range.high < rule.rise) return said("leave", (range.high > 0 ? `The filed rise is under your ${rule.rise}% mark` : range.low < 0 ? "The filed change is a cut" : "No rise is listed for this renewal") + upTo);
  if (range.low < rule.rise) return said("check", "More than one filing may apply. See which program the policy is in.");
  const low = rivals.filter((r) => !r.unread && r.high <= range.low - rule.gap), less = low.filter((r) => r.listed), silent = low.filter((r) => !r.listed), who = (l: Rival[], of: string) => (l.length === 1 ? `${l[0]!.name} has` : `${l.length} of your ${of}carriers have`);
  if (less.length) return said("shop", `${who(less, "other ")} filed at least ${rule.gap} points less${silent.length ? `, and ${who(silent, "")} no change listed` : ""}.`);
  if (silent.length) return said("shop", `${who(silent, "other ")} no change listed, so a quote there may help.`);
  const dim = rivals.filter((r) => r.unread);
  return said("call", !rivals.length ? "You have no other carrier for this line and state on file." : dim.length ? `We know of no other carrier of yours that filed ${rule.gap} points less. A filing from ${dim.length === 1 ? dim[0]!.name : `${dim.length} of them`} still needs a person to read it.` : `None of your other carriers filed ${rule.gap} points less, so a new quote is less likely to help.`);
}
export const LINES: Record<Exclude<LineOf, "other">, string> = { home: "Home", auto: "Auto", dwelling: "Dwelling fire", mobile: "Mobile home", umbrella: "Umbrella" };

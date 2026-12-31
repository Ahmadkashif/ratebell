/** Reads the lists of rate changes that state insurance departments publish. Takes words with their place on the page, so an empty column stays empty. */
export type Word = { x: number; y: number; w: number; s: string };
export type LineOf = "home" | "auto" | "dwelling" | "mobile" | "umbrella" | "other";
export type Filing = {
  company: string; /** Other companies in the same filing. */ also: string[]; number: string; line: LineOf;
  /** First day for new customers and for renewals, as 2027-01-31. Null when the list leaves it blank. */
  fresh: string | null; renew: string | null;
  /** Overall change in percent. Null when the list gives none. */
  pct: number | null; note: string;
};
export type Report = { kind: "serff" | "mississippi"; from: string | null; to: string | null; filings: Filing[]; odd: string[] };

const DAY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, NUMBER = /^[A-Z0-9]{4}-(?:[A-Z]{1,2})?\d{6,12}$/;
export const day = (s: string): string | null => { const m = DAY.exec(s.trim()); if (!m) return null; const d = `${m[3]}-${m[1]!.padStart(2, "0")}-${m[2]!.padStart(2, "0")}`; return Number.isNaN(Date.parse(d)) || new Date(d).toISOString().slice(0, 10) !== d ? null : d; };
/** Words on one height, from left to right. */
export function rowsOf(page: Word[]): Word[][] {
  const out: Word[][] = [];
  for (const w of page.filter((x) => x.s.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) { const last = out.at(-1); if (last && Math.abs(last[0]!.y - w.y) < 3) last.push(w); else out.push([w]); }
  return out.map((r) => r.sort((a, b) => a.x - b.x));
}
const text = (r: Word[]) => r.map((w) => w.s.trim()).join(" ").replace(/\s+/g, " ").trim(), mid = (w: Word) => w.x + w.w / 2;

export function readReport(pages: Word[][]): Report | null {
  const top = pages.slice(0, 1).flatMap(rowsOf).map(text).join("\n");
  if (/SERFF State Rate Change Report/i.test(top)) return serff(pages);
  if (/Mississippi Insurance Department/i.test(top) && /Rate Filing Bulletin/i.test(top)) return mississippi(pages);
  return null;
}
export function lineOf(t: string): LineOf {
  if (/\bcommercial\b|\bbusiness ?(?:auto|owner)|\bgarage\b|\btruck(?:ers|ing)\b|\bfleet\b|\bfarm ?auto|\bprofessional\b/i.test(t) && !/\bpersonal\b|home ?owner|private passenger/i.test(t)) return "other";
  if (/\bumbrella\b|personal liability protection/i.test(t)) return /commercial/i.test(t) ? "other" : "umbrella";
  if (/\bmobile ?-?home|\bmanufactured hom/i.test(t)) return "mobile";
  if (/\bhome ?owner|\bcondo|\brenters?\b|\bunit[- ]owners?\b|\bHO[- ]?0?[3-8]\b|\bhome (?:program|product|polic|insurance|advantage)/i.test(t)) return "home";
  if (/\bprivate passenger|\bpersonal (?:passenger )?(?:auto|vehicle)|\bhousehold[- ]rated auto|\bpersonal lines? auto|\bPPA\b/i.test(t)) return "auto";
  if (/\bdwelling\b|\blandlords?\b/i.test(t)) return "dwelling";
  return "other";
}

/** A line the list doesn't name clearly, though it may be a personal one. A person looks at these. */
export const unclear = (f: Pick<Filing, "line" | "pct" | "note">): boolean => f.line === "other" && f.pct !== null && f.note !== "" && !/commercial|business|liabilit|worker|farm|crop|crime|cyber|profession|loss cost|lcm|bop\b|truck|motor carrier|fleet|church|surety|mortgage|gap\b|all-risk|package|employ|healthcare|dent(?:al|ist)|podiat|medical|umbrella/i.test(f.note);
/** Two dates the wrong way round are most likely a slip in the list itself. */
export const oddDates = (f: Pick<Filing, "fresh" | "renew">): boolean => !!f.fresh && !!f.renew && Date.parse(f.fresh) - Date.parse(f.renew) > 120 * 86_400_000;

function serff(pages: Word[][]): Report {
  const filings: Filing[] = [], odd: string[] = []; let line: LineOf = "other", from: string | null = null, to: string | null = null, wrap = "";
  for (const page of pages) {
    const rows = rowsOf(page), two = rows.map((r) => r.filter((w) => day(w.s))).filter((d) => d.length === 2), mean = (i: number) => two.reduce((n, d) => n + mid(d[i]!), 0) / two.length;
    const head = (re: RegExp) => { const w = page.find((x) => re.test(x.s.trim())); return w ? mid(w) : null; }, at = two.length ? [mean(0), mean(1)] : [head(/\bNew$/i), head(/\bRenew(?:al)?$/i)];
    for (const r of rows) {
      const t = text(r), title = /Rate Change Report\s*[-\u2013]\s*(.+)$/i.exec(t), span = /^(\d\d?\/\d\d?\/\d{4}) to (\d\d?\/\d\d?\/\d{4})$/.exec(t);
      if (title) { line = lineOf(title[1]!); continue; } if (span) { from = day(span[1]!); to = day(span[2]!); continue; }
      const n = r.findIndex((w) => NUMBER.test(w.s.trim())), pct = /(-?\d+(?:\.\d+)?)\s*%/.exec(t);
      if (n < 0) { if (pct || r.some((w) => day(w.s))) odd.push(t); else if (r.length === 1 && filings.length && /^[A-Za-z&,. ()-]+$/.test(t) && !/company name|effective|impact|request|tracking|^page/i.test(t)) wrap = t; continue; }
      const dates = r.filter((w) => day(w.s)); let fresh: string | null = null, renew: string | null = null;
      if (dates.length === 2) [fresh, renew] = dates.map((w) => day(w.s)) as [string, string];
      else if (dates.length === 1 && at[0] != null && at[1] != null) { const d = day(dates[0]!.s); if (Math.abs(mid(dates[0]!) - at[0]) < Math.abs(mid(dates[0]!) - at[1])) fresh = d; else renew = d; }
      const company = [wrap, ...r.slice(0, n).map((w) => w.s.trim())].filter((s) => s && s !== "*").join(" ").replace(/^\*\s*/, ""); wrap = "";
      if (!company || !pct || (dates.length === 1 && at[0] == null)) odd.push(t);
      filings.push({ company, also: [], number: r[n]!.s.trim(), line, fresh, renew, pct: pct ? Number(pct[1]) : null, note: "" });
    }
  }
  return { kind: "serff", from, to, filings, odd };
}

/** "an overall rate decrease of 13.3%" is -13.3, and so is "a decrease of -13.3%". Null when the words leave any doubt. */
export function change(t: string): number | null {
  // A filing that corrects an earlier one names both numbers. A person must read it.
  if (/\bprevious\b[^.]{0,80}filing|\bprior filing/i.test(t) && (t.match(/%/g) ?? []).length > 1) return null;
  const signed = (sign: string | undefined, n: string, down: boolean) => (sign === "-" || down ? -Number(n) || 0 : Number(n));
  const all = [...t.matchAll(/(?:overall|total|average|isolated|combined|statewide)[^.%]{0,60}?(?:(?<![\w])(increase|decrease|change|impact|effect)[^.%\d-]{0,40})?([-+]?)\s?(\d+(?:\.\d+)?)\s*%/gi)], own = all.find((m) => /isolated/i.test(m[0])) ?? all[0];
  if (own) return signed(own[2], own[3]!, /decrease/i.test(own[0]) || (/\b(?:overall|total)\b/i.test(own[0]) && !own[1] && /^\s*(?:rate )?decrease/i.test(t.slice(own.index + own[0].length))));
  const says = /represent\w* an? ([-+]?)\s?(\d+(?:\.\d+)?)\s*% (?:overall|statewide|average)[^.]{0,30}?(increase|decrease|change)/i.exec(t); if (says) return signed(says[1], says[2]!, /decrease/i.test(says[3]!));
  // Only one percentage in the whole text, and a word for its direction beside it.
  if ((t.match(/%/g) ?? []).length === 1) {
    const before = /\b(increase|decrease|reduction|rate level change) of ([-+]?)\s?(\d+(?:\.\d+)?)\s*%/i.exec(t), after = /([-+]?)(\d+(?:\.\d+)?)\s*% (?:rate )?(increase|decrease|reduction)/i.exec(t);
    if (before) return signed(before[2], before[3]!, /decrease|reduction/i.test(before[1]!)); if (after) return signed(after[1], after[2]!, !/increase/i.test(after[3]!));
  }
  return /\b(?:no|zero) (?:overall )?(?:rate )?(?:impact|change|effect)|rate[- ]neutral|revenue[- ]neutral|\bneutral \(?(?:impact|0(?:\.0+)?%)/i.test(t) ? 0 : null;
}
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
function mississippi(pages: Word[][]): Report {
  const rows = pages.flatMap(rowsOf), filings: Filing[] = [], odd: string[] = []; let block: Word[][] | null = null, from: string | null = null, to: string | null = null;
  const close = () => {
    if (!block) return; const all = block.map(text), i = block.findIndex((r) => NUMBER.test(r.at(-1)!.s.trim().split(" ").at(-1)!)); if (i < 0) { if (all.length) odd.push(all.join(" ").slice(0, 200)); return; }
    const number = all[i]!.split(" ").at(-1)!, company = [...all.slice(0, i), all[i]!.slice(0, -number.length)].join(" ").trim(), rest = all.slice(i + 1).filter((t) => !/^\d{1,2}$/.test(t));
    const start = rest.findIndex((t) => /^(?:The|Both|These|This) (?:group|compan|filing)|\b(?:files?|filing|filed|represents?|reflects?|submit\w*|revis\w+|introduc\w+)\b/i.test(t) || /^(?:New|Renew) Business Date/i.test(t)), also = rest.slice(0, Math.max(0, start)).filter((t) => !/^other compan/i.test(t)), body = rest.slice(Math.max(0, start)).join(" ");
    const date = (re: RegExp) => { const m = re.exec(body); return m ? day(m[1]!) : null; }, note = body.replace(/(?:New|Renew(?:al)?) Business Date:?\s*(?:\d+\/\d+\/\d+)?/gi, "").replace(/\s+/g, " ").trim();
    filings.push({ company, also, number, line: lineOf(note), fresh: date(/(?<!Re)New Business Date:?\s*(\d+\/\d+\/\d{4})/i), renew: date(/Renew(?:al)? Business Date:?\s*(\d+\/\d+\/\d{4})/i), pct: change(note), note });
  };
  for (const r of rows) {
    const t = text(r), named = block ? [] : (t.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => MONTHS.indexOf(w)).filter((n) => n >= 0), year = /\b(20\d\d)\b/.exec(t);
    if (named.length && year) { from ??= `${year[1]}-${String(named[0]! + 1).padStart(2, "0")}-01`; to = new Date(Date.UTC(+year[1]!, named.at(-1)! + 1, 0)).toISOString().slice(0, 10); continue; }
    if (/^(?:LEAD )?COMPANY\b.*FILING NUMBER$/i.test(t)) { close(); block = []; continue; }
    block?.push(r);
  }
  close();
  return { kind: "mississippi", from, to, filings, odd };
}

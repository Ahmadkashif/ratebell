/** Links the short names an agency uses to the legal names in a state's list. It only proposes: a person confirms every link. */
const LONG: Record<string, string> = { ins: "insurance", insur: "insurance", co: "company", cos: "company", corp: "corporation", cas: "casualty", mut: "mutual", prop: "property", natl: "national", nat: "national", amer: "american", am: "american", indem: "indemnity", assur: "assurance", exch: "exchange", gen: "general", inds: "industries", ins_: "insurance", pers: "personal", fed: "federal", grp: "group", svcs: "services", assoc: "association", auto: "automobile", "p&c": "property casualty", pc: "property casualty", "&": "", and: "" };
const EMPTY = new Set(["the", "of", "a", "company", "insurance", "inc", "incorporated", "corporation", "llc", "group", "si", "ltd", "an", "assurance"]), COMMON = new Set(["mutual", "casualty", "property", "national", "american", "general", "fire", "indemnity", "exchange", "personal", "automobile", "first", "united", "home", "america", "states", "specialty", "select", "preferred", "association", "state", "vehicle", "lines", "standard", "security"]);
export const words = (s: string): string[] => s.toLowerCase().replace(/p\s*&\s*c\b/g, "p&c").replace(/[.,'\u2019()]/g, "").replace(/[-/]/g, " ").split(/\s+/).flatMap((w) => (LONG[w] ?? w).split(" ")).filter(Boolean);
/** The same company written two ways gives the same key: "Safeco Ins. Co. of America" and "SAFECO INSURANCE COMPANY OF AMERICA". */
export const key = (s: string): string => words(s).filter((w) => !["the", "inc", "incorporated", "llc", "si", "an"].includes(w)).join(" ");
const core = (s: string) => words(s).filter((w) => !EMPTY.has(w));
export type Known = { name: string; /** First letters of its filing numbers: companies of one group often share them. */ codes: string[] };
export type Match = { name: string; sure: boolean; why: "same" | "words" | "group" };

/** Legal names that may be the carrier, best first. `sure` only when the whole name is the same. */
export function propose(carrier: string, known: Known[]): Match[] {
  const k = key(carrier), mine = core(carrier); if (!k) return [];
  const same = known.filter((c) => key(c.name) === k); if (same.length) return same.map((c) => ({ name: c.name, sure: true, why: "same" }));
  const scored = known.map((c) => { const his = core(c.name), both = mine.filter((w) => his.includes(w)), brand = both.filter((w) => !COMMON.has(w)); return { c, score: brand.length * 3 + both.length - Math.abs(his.length - mine.length) * 0.1 - (his[0] === mine[0] ? 0 : 1), ok: brand.length > 0 || (both.length >= 2 && both.length === mine.length) }; }).filter((x) => x.ok).sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name));
  const first = scored.slice(0, 12).map((x) => x.c), codes = new Set(first.slice(0, 3).flatMap((c) => c.codes)), group = known.filter((c) => !first.includes(c) && c.codes.some((x) => codes.has(x)));
  return [...first.map((c): Match => ({ name: c.name, sure: false, why: "words" })), ...group.slice(0, 12).map((c): Match => ({ name: c.name, sure: false, why: "group" }))];
}

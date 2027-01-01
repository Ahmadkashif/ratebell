import { type Policy, readBook, STATES } from "../engine/book.ts";
import { type Match, key, propose } from "../engine/carriers.ts";
import { type Filing, type LineOf, oddDates, readReport, unclear } from "../engine/filings.ts";
import { type Forecast, forecast, LINES, mayTouch, touching } from "../engine/forecast.ts";
import { RATE_NEEDED, readRates } from "../engine/ratesheet.ts";
import { db } from "../server/db.ts";
import { sendMail } from "../server/email.ts";
import { env } from "../server/env.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, saveFile } from "../server/files.ts";
import { assertRoom } from "../server/plans.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { today } from "../server/zone.ts";
import { assertCanDelete } from "./finished.ts";
import { pdfWords } from "./readlist.ts";
import type { Book, Box, CarrierRow, ChangeSetup, End, Filed, FilingRow, FixFiling, LinkCarrier, NewCarrier, Notice, PolicyRow, RateSheet, Renewal, ReportRow, SetupRow, Work } from "./types.ts";
import { OUTCOMES } from "./types.ts";
import { addDays, calm, daysFrom, longDay, many } from "./words.ts";

export type Read = { id: string; data: Scoped };
export type Desk = Read & { userId: string | null; userName: string; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };
/** For what only an owner can do. */
export type Keeper = Desk & Pick<Workspace, "role">;
const ALL = 100_000, list = (s: string) => JSON.parse(s) as string[], place = (state: string, line: string) => `${state}/${line}`;

export function setupOf(ws: Read): SetupRow { return ws.data.list<SetupRow>("setup")[0] ?? ws.data.insert<SetupRow>("setup", {}); }
export function changeSetup(ws: Desk, g: ChangeSetup): SetupRow { const old = setupOf(ws), now = ws.data.update<SetupRow>("setup", old.id, g); ws.record("setup.changed", null, `${old.rise}%, ${old.per_week} a week`, `${now.rise}%, ${now.per_week} a week`); return now; }

// Lists of rate changes

export const reports = (ws: Read) => ws.data.list<ReportRow>("report", { desc: true, limit: ALL });
export const getReport = (ws: Read, id: string) => ws.data.get<ReportRow>("report", id, "That list");
export const filingsIn = (ws: Read, id: string) => ws.data.list<FilingRow>("filing", { where: { report_id: id }, order: "company", limit: ALL });
const asFiled = (r: FilingRow): Filed => ({ id: r.id, report: r.report_id, company: r.company, also: list(r.also), number: r.number, line: r.line, fresh: r.fresh, renew: r.renew, pct: r.pct, note: r.note, look: r.look });
/** Why a person should look at a filing before we use it. */
export function lookAt(f: Filing): string {
  if (unclear(f)) return "The list doesn't say clearly which line this is for.";
  if (f.line === "other") return "";
  // A new program with no renewal date changes nothing for a client who already has a policy.
  if (f.pct === null) return f.renew || !/\binitial\b|\bintroduc|\bimplement a new\b|\bnew business only\b/i.test(f.note) ? "The list gives no overall percentage that we can read." : "";
  if (f.pct !== 0 && !f.renew) return "The list gives no date for renewals. If the change is for new customers only, don't use this filing.";
  return oddDates(f) ? "The renewal date comes long before the date for new customers. That looks like a slip in the list." : "";
}
type Meta = { state: string; kind: ReportRow["kind"]; name: string; from: string | null; to: string | null; lines: LineOf[]; fileId: string | null; odd: string[] };
type Before = Map<string, string>;
const adviceNow = (ws: Read): Before => new Map(board(ws).filter((r) => r.box === "todo").map((r) => [r.p.id, r.f.advice]));

export function putList(ws: Desk, m: Meta, filings: Filing[]) {
  const keep = filings.filter((f) => f.line !== "other" || lookAt(f));
  if (!keep.length) throw new Oops(415, "There is no change to a home, auto, dwelling, mobile home or umbrella rate in this list.");
  return db().transaction(() => {
    const report = ws.data.insert<ReportRow>("report", { state: m.state, kind: m.kind, name: m.name, from_day: m.from, to_day: m.to, lines: m.lines, file_id: m.fileId, skipped: filings.length - keep.length, odd: m.odd.slice(0, 50), by_name: ws.userName });
    const known = new Map(ws.data.list<FilingRow>("filing", { where: { state: m.state }, limit: ALL }).map((f) => [`${f.number}|${f.company}|${f.line}`, f])); let fresh = 0;
    const here = new Map<string, number>();
    for (const x of keep) {
      // Two rows with one number may be two programs. The second must not push out the first.
      const same = `${x.number}|${x.company}|${x.line}`, n = (here.get(same) ?? 0) + 1; here.set(same, n); const f = n > 1 ? { ...x, number: `${x.number} (${n})` } : x;
      // A list that comes out again each month repeats its rows. The newest one counts, but a person's correction stays.
      const old = known.get(`${f.number}|${f.company}|${f.line}`), row = { report_id: report.id, also: f.also, fresh: f.fresh, renew: f.renew, pct: f.pct, note: f.note, look: lookAt(f) };
      if (old) { ws.data.update("filing", old.id, old.fixed ? { report_id: report.id } : row); continue; }
      const made = ws.data.insert<FilingRow>("filing", { ...row, state: m.state, company: f.company, number: f.number, line: f.line }); known.set(`${f.number}|${f.company}|${f.line}`, made); fresh++;
    }
    linkSame(ws); ws.record("list.added", m.name, undefined, `${stateName(m.state)}, ${many(keep.length, "filing")}`);
    return { report, filings: keep.length, fresh, look: keep.filter(lookAt).length, skipped: filings.length - keep.length, odd: m.odd.length };
  })();
}
const stateName = (s: string) => STATES[s] ?? s;
export async function addStatePdf(ws: Desk, file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer()); if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Oops(415, "That is not a PDF. For a spreadsheet, use the other form.");
  const read = readReport(await pdfWords(bytes));
  if (!read) throw new Oops(415, "We don't know this state's list. We read Oklahoma's rate change reports and Mississippi's monthly bulletin. For another state, add its changes as a spreadsheet or type a carrier's notice.");
  if (!read.filings.length) throw new Oops(415, "We found no filings in this PDF.");
  const state = read.kind === "serff" ? "OK" : "MS", lines = read.kind === "serff" ? [...new Set(read.filings.map((f) => f.line))].filter((l) => l !== "other") : (Object.keys(LINES) as LineOf[]);
  const before = adviceNow(ws), kept = await saveFile(ws.id, ws.userId, { name: file.name, bytes }, ["application/pdf"]);
  try { const out = putList(ws, { state, kind: read.kind, name: file.name, from: read.from, to: read.to, lines, fileId: kept.id, odd: read.odd }, read.filings); return { ...out, told: await tell(ws, before, file.name) }; } catch (e) { deleteFile(ws.id, kept.id); throw e; }
}
export async function addRateSheet(ws: Desk, g: RateSheet) {
  if (RATE_NEEDED.some((f) => g.columns[f] === undefined)) throw new Oops(400, "Choose the columns for the company, the line, the first renewal date and the change.");
  const { filings, bad, ask } = readRates(g.rows, g.columns, g.scale); if (ask && !g.scale) throw new Oops(400, `Say whether ${ask} in the change column means ${ask}% or a hundred times that.`); if (!filings.length) throw new Oops(400, `We could not read any row. ${bad[0] ? `Row ${bad[0].row}: ${bad[0].why}` : ""}`.trim());
  const before = adviceNow(ws), out = putList(ws, { state: g.state, kind: "table", name: g.name, from: null, to: null, lines: [], fileId: null, odd: bad.map((b) => `Row ${b.row}: ${b.why}`) }, filings);
  return { ...out, told: await tell(ws, before, g.name) };
}
export async function addNotice(ws: Desk, g: Notice) {
  const before = adviceNow(ws), name = `Notice from ${g.company}`;
  const out = putList(ws, { state: g.state, kind: "typed", name, from: null, to: null, lines: [], fileId: null, odd: [] }, [{ company: g.company, also: [], number: g.number || `Notice ${g.renew}`, line: g.line, fresh: g.renew, renew: g.renew, pct: g.pct, note: g.note }]);
  return { ...out, told: await tell(ws, before, name) };
}
/** How many closed renewals were judged on each list. Without the list, nobody can see why. */
export const judgedOn = (rows: Renewal[]): Map<string, number> => { const n = new Map<string, number>(); for (const r of rows) for (const l of r.lists) n.set(l, (n.get(l) ?? 0) + 1); return n; };
export function removeReport(ws: Keeper, id: string) { getReport(ws, id); const n = judgedOn(board(ws)).get(id); assertCanDelete(ws, n ? "yes" : null, `${many(n ?? 0, "closed renewal was", "closed renewals were")} judged on this list.`); const r = ws.data.remove<ReportRow>("report", id, "That list"); if (r.file_id) try { deleteFile(ws.id, r.file_id); } catch { /* deleted on the Files page */ } ws.record("list.deleted", r.name); }
export function fixFiling(ws: Desk, id: string, g: FixFiling): FilingRow {
  const old = ws.data.get<FilingRow>("filing", id, "That filing"), say = (f: FilingRow) => `${f.line in LINES ? LINES[f.line as keyof typeof LINES] : "Line not clear"}, ${f.pct ?? "no"}%, renewals from ${f.renew ?? "no date"}`;
  if ("off" in g) { const f = ws.data.update<FilingRow>("filing", id, { off: g.off }); ws.record(g.off ? "filing.off" : "filing.on", `${calm(f.company)}, ${f.number}`); return f; }
  const twin = ws.data.list<FilingRow>("filing", { where: { state: old.state, number: old.number, company: old.company, line: g.line } })[0]; if (twin && twin.id !== id) throw new Oops(409, "This filing is already in the list for that line.");
  const f = ws.data.update<FilingRow>("filing", id, { line: g.line, pct: g.pct, renew: g.renew, fresh: g.fresh || g.renew, look: "", fixed: true }); ws.record("filing.corrected", `${calm(f.company)}, ${f.number}`, say(old), say(f)); return f;
}

// Carriers

export const carriers = (ws: Read) => ws.data.list<CarrierRow>("carrier", { order: "name", limit: ALL });
/** Every company named in the lists, with the first letters of its filing numbers. */
export function companies(ws: Read): { name: string; codes: string[]; filings: number }[] {
  const by = new Map<string, { name: string; codes: Set<string>; filings: number }>();
  for (const f of ws.data.list<FilingRow>("filing", { limit: ALL })) for (const name of [f.company, ...list(f.also)]) {
    const k = key(name), at = by.get(k) ?? { name, codes: new Set<string>(), filings: 0 }; at.filings++; const code = /^([A-Z0-9]{4})-/.exec(f.number)?.[1]; if (code) at.codes.add(code); by.set(k, at);
  }
  return [...by.values()].map((c) => ({ ...c, codes: [...c.codes] }));
}
/** A company with exactly the same name needs no question. Everything else waits for a person. */
function linkSame(ws: Desk) {
  const known = companies(ws);
  for (const c of carriers(ws)) { if (c.checked_by) continue; const same = known.filter((k) => key(k.name) === c.key); if (same.length) ws.data.update("carrier", c.id, { legal: same.map((s) => s.name), checked_by: "Same name" }); }
}
export type Linked = CarrierRow & { names: string[]; places: string[]; own: string[]; renewals: number; offers: Match[]; /** Names that came up after somebody last looked. */ fresh: string[] };
export function linked(ws: Read): Linked[] {
  const known = companies(ws), used = db().prepare("select carrier_id, state || '/' || line as at, count(*) n from policy where workspace_id = ? group by 1, 2").all(ws.id) as { carrier_id: string; at: string; n: number }[];
  return carriers(ws).map((c) => {
    const mine = used.filter((u) => u.carrier_id === c.id), names = list(c.legal), offers = propose(c.name, known), seen = new Set([...list(c.seen), ...names].map(key));
    return { ...c, names, own: mine.map((u) => u.at), places: [...new Set([...mine.map((u) => u.at), ...list(c.extra)])], renewals: mine.reduce((n, u) => n + u.n, 0), offers, fresh: c.checked_by ? offers.filter((o) => o.why === "words" && !seen.has(key(o.name))).map((o) => o.name) : [] };
  });
}
export function linkCarrier(ws: Desk, id: string, g: LinkCarrier): CarrierRow {
  const c = ws.data.get<CarrierRow>("carrier", id, "That carrier"), known = new Map(companies(ws).map((k) => [key(k.name), k.name])), legal = [...new Set(g.legal.map((n) => known.get(key(n)) ?? ""))];
  if (legal.includes("")) throw new Oops(400, "One of those companies is not in your lists.");
  const now = ws.data.update<CarrierRow>("carrier", id, { legal, seen: propose(c.name, companies(ws)).map((o) => o.name), checked_by: ws.userName, ...(g.extra ? { extra: g.extra } : {}) });
  ws.record("carrier.linked", c.name, list(c.legal).map(calm).join(", ") || undefined, legal.map(calm).join(", ") || "None of the companies listed"); return now;
}
export function addCarrier(ws: Desk, g: NewCarrier): CarrierRow {
  const k = key(g.name); if (!k) throw new Oops(400, "Give the carrier's name."); if (carriers(ws).some((c) => c.key === k)) throw new Oops(409, "That carrier is already here.");
  const c = ws.data.insert<CarrierRow>("carrier", { name: g.name, key: k, extra: [place(g.state, g.line)] }); linkSame(ws); ws.record("carrier.added", c.name); return ws.data.get<CarrierRow>("carrier", c.id);
}
export function removeCarrier(ws: Desk, id: string) {
  if (ws.data.list("policy", { where: { carrier_id: id }, limit: 1 }).length) throw new Oops(409, "This carrier has renewals in your book, so it stays."); const c = ws.data.remove<CarrierRow>("carrier", id, "That carrier"); ws.record("carrier.deleted", c.name);
}

// Renewals

export const policies = (ws: Read) => ws.data.list<PolicyRow>("policy", { order: "renews", limit: ALL });
function boxOf(p: PolicyRow, f: Forecast, days: number, ahead: number): Box {
  if (p.outcome) return "done"; if (days < 0) return p.choice && p.choice !== "leave" ? "ended" : "quiet"; if (p.choice === "leave") return "quiet"; if (p.choice) return "working";
  if (f.advice === "leave" || f.advice === "unknown") return "quiet"; return days > ahead ? "later" : "todo";
}
/** Every renewal with what the filed changes mean for it. The one place where the engine meets the agency's data. */
export function board(ws: Read, day = today(ws)): Renewal[] {
  const set = setupOf(ws), rule = { rise: set.rise, gap: set.gap }, cs = linked(ws), byId = new Map(cs.map((c) => [c.id, c])), at = new Map<string, Filed[]>(), wait = new Map<string, Filed[]>(), born = new Map<string, string>(), lists = reports(ws), known = new Set<string>(), to = new Map<string, string>();
  for (const r of ws.data.list<FilingRow>("filing", { limit: ALL })) { known.add(place(r.state, r.line)); born.set(r.id, r.created_at); if (r.off || (r.line === "other" && !r.look)) continue; const f = asFiled(r), into = r.look ? wait : at; for (const n of new Set([f.company, ...f.also].map(key))) { const k = `${place(r.state, r.line)}/${n}`; into.set(k, [...(into.get(k) ?? []), f]); } }
  for (const r of lists) for (const l of list(r.lines)) { const k = place(r.state, l); known.add(k); if (r.to_day && r.to_day > (to.get(k) ?? "")) to.set(k, r.to_day); }
  const memo = new Map<string, Filed[]>(), filed = (c: Linked, where: string, from = at) => { const k = `${c.id}|${where}|${from === at}`; let got = memo.get(k); if (!got) { got = [...new Map(c.names.flatMap((n) => from.get(`${where}/${key(n)}`) ?? []).map((f) => [f.id, f])).values()]; memo.set(k, got); } return got; };
  // A filing that waits for a person may be about this line, or the list may not say which line it is about.
  const waits = (c: Linked, state: string, where: string) => [...filed(c, where, wait), ...filed(c, place(state, "other"), wait)];
  // What a closed renewal was judged on: the filings that touched it or a rival of it, and the list that said how far it runs. Later ones played no part.
  const basis = (p: PolicyRow, own: Filed[], others: { filings: Filed[]; waiting: Filed[] }[]): string[] => {
    const then = (at: string) => at <= p.finished_at!, old = (x: Filed[]) => x.filter((f) => then(born.get(f.id)!)).map((f) => f.report), by = [...old(own), ...others.flatMap((o) => [...old(touching(o.filings.map((f) => ({ ...f, fresh: f.fresh ?? f.renew })), p.renews, p.term, "fresh")), ...old(mayTouch(o.waiting, p.renews, p.term, "fresh"))])];
    const far = lists.filter((l) => l.to_day && l.state === p.state && then(l.created_at) && list(l.lines).includes(p.line)).sort((a, b) => b.to_day!.localeCompare(a.to_day!))[0]; return [...new Set([...by, ...(far ? [far.id] : [])])];
  };
  const rows = policies(ws).map((p): Renewal => {
    const c = byId.get(p.carrier_id)!, where = place(p.state, p.line), skip = new Set(list(p.skip)), mine = filed(c, where), dim = waits(c, p.state, where), others = cs.filter((o) => o.id !== c.id && o.checked_by && o.places.includes(where)).map((o) => ({ name: o.name, filings: filed(o, where), waiting: waits(o, p.state, where) }));
    const covered = to.get(where) ?? null, on = (x: Filed) => !skip.has(x.id), f = forecast(p, c.checked_by ? mine.filter(on) : null, others, covered, { rule, waiting: dim.filter(on), hasList: known.has(where) || dim.length > 0 }), days = daysFrom(day, p.renews), touch = touching(mine, p.renews, p.term), may = mayTouch(dim, p.renews, p.term);
    return { p, carrier: c.name, f, own: touch.filter(on), waiting: may.filter(on), skipped: [...touch, ...may].filter((x) => skip.has(x.id)), days, box: boxOf(p, f, days, set.ahead), week: false, covered, lists: p.finished_at && c.checked_by ? basis(p, [...touch, ...may], others) : [] };
  });
  // This week's: the most dollars at stake first, as many as the agency can do. What somebody already took counts too.
  const open = rows.filter((r) => r.box === "todo").sort((a, b) => b.f.dollars.low - a.f.dollars.low || b.f.dollars.high - a.f.dollars.high || a.days - b.days);
  for (const r of open.slice(0, set.per_week)) r.week = true; return rows;
}
export function getRenewal(ws: Read, id: string): Renewal { ws.data.get("policy", id, "That renewal"); return board(ws).find((r) => r.p.id === id)!; }

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 });
const plain = (p: Pick<PolicyRow, "client" | "line" | "state" | "premium" | "term">) => `${p.client}, ${p.line}, ${p.state}, ${money(p.premium)} for ${many(p.term, "month")}`;
/** How a renewal ended, in words, so that the history still knows it when somebody takes the end back. */
export const endOf = (p: PolicyRow) => `${p.outcome === "moved" ? `Moved to ${p.moved_to}` : OUTCOMES[p.outcome!]}, ${p.final_premium ? `new premium ${money(p.final_premium)}` : "no new premium noted"}${p.by_list ? ", read from the next renewal list" : ""}`;
export async function addBook(ws: Desk, g: Book) {
  const set = setupOf(ws), { good, bad } = readBook(g.rows, g.columns, set.state); if (!good.length) throw new Oops(400, `We could not read any row. ${bad[0] ? `Row ${bad[0].row}: ${bad[0].why}` : ""}`.trim());
  const old = new Map<string, PolicyRow[]>(); for (const p of policies(ws)) old.set(p.number, [...(old.get(p.number) ?? []), p]);
  const isNew = (p: Policy) => !old.get(p.number)?.some((o) => o.renews === p.renews), cut = addDays(today(ws), -31); assertRoom(ws.id, "renewals", { adding: good.filter((p) => isNew(p) && p.renews >= cut).length });
  return db().transaction(() => {
    const cs = new Map(carriers(ws).map((c) => [c.key, c])); let added = 0, changed = 0, closed = 0; const made: string[] = [];
    for (const p of good) {
      const k = key(p.carrier) || p.carrier.toLowerCase(); let c = cs.get(k); if (!c) { c = ws.data.insert<CarrierRow>("carrier", { name: p.carrier, key: k }); cs.set(k, c); made.push(c.name); }
      const row = { carrier_id: c.id, client: p.client, line: p.line, state: p.state, premium: p.premium, term: p.term, contact: p.contact, handler: p.handler }, same = old.get(p.number)?.find((o) => o.renews === p.renews);
      if (same) { if (same.finished_at) { const was = plain(same), now = plain({ ...same, ...row }); if (was !== now) ws.record("renewal.changed", `${same.client}, ${same.number}`, was, now); } ws.data.update("policy", same.id, row); changed++; } else { ws.data.insert("policy", { ...row, number: p.number, renews: p.renews }); added++; }
      // The same policy with its next renewal date: it stayed, and this is what it costs now.
      const last = old.get(p.number)?.filter((o) => o.renews < p.renews && !o.outcome).sort((a, b) => b.renews.localeCompare(a.renews))[0];
      if (last && last.carrier_id === c.id && Math.abs(daysFrom(last.renews, p.renews) - p.term * 30.4) < 20) { ws.data.update("policy", last.id, { outcome: "kept", final_premium: p.premium, by_list: true }); closed++; }
    }
    linkSame(ws); ws.record("book.added", g.name, undefined, many(good.length, "renewal")); const left = linked(ws).filter((c) => !c.checked_by && c.renewals).length;
    return { read: good.length, added, changed, closed, carriers: made, unlinked: left, bad: bad.slice(0, 200), badCount: bad.length };
  })();
}
export function removePolicy(ws: Keeper, id: string) { assertCanDelete(ws, ws.data.get<PolicyRow>("policy", id, "That renewal").finished_at, "This renewal was closed."); const p = ws.data.remove<PolicyRow>("policy", id); ws.record("renewal.deleted", `${p.client}, ${p.number}`); }

export const members = (ws: Read) => db().prepare("select u.id, u.name, u.email from member m join user u on u.id = m.userId where m.organizationId = ? order by u.name").all(ws.id) as { id: string; name: string; email: string }[];
export function work(ws: Desk, id: string, g: Work): PolicyRow {
  const p = ws.data.get<PolicyRow>("policy", id, "That renewal"), who = `${p.client}, ${p.number}`, set: Record<string, unknown> = {};
  if (g.worker !== undefined) { const m = members(ws).find((x) => x.id === g.worker); if (g.worker && !m) throw new Oops(404, "That person is not in this workspace."); set.worker_id = g.worker; if (g.worker !== p.worker_id) ws.record("renewal.given", who, undefined, m?.name ?? "Nobody"); }
  if (g.choice !== undefined) { if (p.outcome) throw new Oops(409, "This renewal already has an end. Take that back first."); set.choice = g.choice; if (g.choice && g.worker === undefined && !p.worker_id) set.worker_id = ws.userId; ws.record(g.choice ? `renewal.${g.choice}` : "renewal.reopened", who); }
  if (g.note !== undefined) { set.note = g.note; if (g.note !== p.note) ws.record("renewal.note", who, p.note, g.note); }
  if (g.skip) { const f = ws.data.get<FilingRow>("filing", g.skip.filing, "That filing"), now = new Set(list(p.skip)); if (g.skip.on) now.add(f.id); else now.delete(f.id); set.skip = [...now]; ws.record(g.skip.on ? "renewal.skip" : "renewal.unskip", who, undefined, f.number); }
  return ws.data.update<PolicyRow>("policy", id, set);
}
export function end(ws: Desk, id: string, g: End): PolicyRow {
  const p = ws.data.get<PolicyRow>("policy", id, "That renewal"), who = `${p.client}, ${p.number}`;
  if (!g.outcome) { if (!p.outcome) return p; ws.record("renewal.unended", who, endOf(p)); return ws.data.update<PolicyRow>("policy", id, { outcome: null, final_premium: null, moved_to: "", by_list: false }); }
  if (g.outcome === "moved" && !g.to) throw new Oops(400, "Say which carrier it moved to.");
  const now = ws.data.update<PolicyRow>("policy", id, { outcome: g.outcome, final_premium: g.premium || null, moved_to: g.outcome === "moved" ? g.to : "", by_list: false }); ws.record(`renewal.${g.outcome}`, who, p.outcome ? endOf(p) : `Premium ${money(p.premium)}`, endOf(now)); return now;
}

/** Tells the people who asked how many renewals a new list added to the work. No client names: email is not private. */
async function tell(ws: Desk, before: Before, name: string): Promise<number> {
  const rows = board(ws).filter((r) => r.box === "todo" && before.get(r.p.id) !== r.f.advice); if (!rows.length) return 0;
  const to = db().prepare("select u.email from teller t join user u on u.id = t.user_id join member m on m.userId = t.user_id and m.organizationId = t.workspace_id where t.workspace_id = ?").all(ws.id) as { email: string }[], shop = rows.filter((r) => r.f.advice === "shop").length;
  for (const t of to) await sendMail({ to: t.email, subject: `${many(rows.length, "renewal")} to look at after a new rate list`, text: `${ws.userName} added "${name}". ${many(rows.length, "renewal")} in the next ${setupOf(ws).ahead} days ${rows.length === 1 ? "has" : "have"} new advice, and ${shop} of them ${shop === 1 ? "is" : "are"} worth re-shopping.\n\nOpen them here: ${env.appUrl}/app\n\nThis message leaves out names on purpose.` });
  return to.length;
}
export function setTeller(ws: Desk, on: boolean) { const old = ws.data.list<{ id: string }>("teller", { where: { user_id: ws.userId } })[0]; if (on && !old) ws.data.insert("teller", { user_id: ws.userId }); if (!on && old) ws.data.remove("teller", old.id); }
export const isTold = (ws: Desk) => ws.data.list("teller", { where: { user_id: ws.userId } }).length > 0;

// How it went

export type Result = { r: Renewal; /** Real change in percent, for policies that stayed. */ real: number | null; /** Inside, above or below the filed range. */ against: "in" | "above" | "below" | null };
export function results(rows: Renewal[]): Result[] {
  return rows.filter((r) => r.box === "done").sort((a, b) => b.p.renews.localeCompare(a.p.renews)).map((r) => {
    const real = r.p.outcome === "kept" && r.p.final_premium ? Math.round((r.p.final_premium / r.p.premium - 1) * 1000) / 10 : null, { low, high } = r.f.range;
    return { r, real, against: real === null || !r.own.length || r.waiting.length ? null : real > high + 1 ? "above" : real < low - 1 ? "below" : "in" };
  });
}

// The letter

/** A letter the agency can change before it goes out. It says what was filed, and that this is not the client's own price. */
export function letterOf(r: Renewal, from: { agency: string; phone: string; person: string }): string {
  const line = LINES[r.p.line as keyof typeof LINES]?.toLowerCase() ?? "insurance", one = r.own.filter((f) => f.pct), up = r.f.range.high > 0, f = one[0];
  const name = `${r.carrier} has`, rates = `a change to its ${line} rates with the ${stateName(r.p.state)} insurance department`, more = r.waiting.length ? ` It has filed something else that we are still checking.` : "";
  const told = !f ? (r.f.advice === "unknown" || r.waiting.length ? `We are still checking whether ${name} filed ${rates}.` : r.covered ? `In the state's list up to ${longDay(r.covered)}, we found no filing by ${r.carrier} that changes its ${line} rates for your renewal. A later one can still do that.` : `We know of no filing by ${r.carrier} that changes its ${line} rates for your renewal. There may be one that we haven't seen.`)
    : one.length > 1 ? `${r.carrier} has filed ${one.length} changes to its ${line} rates in ${stateName(r.p.state)}. Taken together they come to ${r.f.range.low === r.f.range.high ? `${r.f.range.low}%` : `between ${r.f.range.low}% and ${r.f.range.high}%`} on average.`
      : `${calm(f.company)} told the ${stateName(r.p.state)} insurance department that its ${line} rates ${f.pct! > 0 ? "go up" : "go down"} by ${Math.abs(f.pct!)}% on average, for renewals from ${longDay(f.renew!)} (filing ${f.number}).`, average = !f ? "The carrier sets your price, and you will see it in your renewal offer." : `That is an average over all of its customers in the state. Your own price may ${up ? "rise more, rise less or stay as it is" : "still change"}. The carrier sets it, and you will see it in your renewal offer.`;
  const plan = r.p.choice === "shop" || (!r.p.choice && r.f.advice === "shop") ? "We are asking our other carriers for a price before your renewal, so you can compare. You don't need to do anything yet." : "We would like to go over your cover with you before then.";
  return [`Dear ${r.p.client},`, `Your ${line} policy ${r.p.number} with ${r.carrier} renews on ${longDay(r.p.renews)}.`, told + (f ? more : ""), average, plan,
    "Please tell us about anything that has changed: a new roof, an alarm, a new driver, fewer miles, or a car or home you have sold. It can change the price.", `Please keep your policy in force until a new one is confirmed in writing.`, `${from.person}\n${from.agency}${from.phone ? `\n${from.phone}` : ""}`].join("\n\n");
}

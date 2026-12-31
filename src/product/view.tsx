import { type Advice, LINES, rangeWords } from "@/engine/forecast";
import { ADVICE, type Renewal } from "./types";
import { dollars, longDay, many, shortDay, span } from "./words";

/** One small drawing for each line, so a list can be read by shape. */
export const LineIcon = ({ line }: { line: string }) => <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" className="line-icon" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
  {line === "auto" ? <><path d="M3 16v-4l2-1 2.500-4.500h8L18.500 11l2.500 1v4z" /><circle cx="7.500" cy="17" r="2" fill="#fff" /><circle cx="16.500" cy="17" r="2" fill="#fff" /></>
    : line === "mobile" ? <><path d="M2 7h20v9H2zM6 16v3M18 16v3" /><path d="M6 10h3v3H6zM14 16v-6h3v6" /></>
    : line === "umbrella" ? <path d="M2.500 13a9.500 9.500 0 0 1 19 0zM12 13v6a2 2 0 0 0 4 0M12 3.500V2" />
    : line === "dwelling" ? <><path d="M3 11l5-4.500 5 4.500v9H3zM13 13l4-3.500 4 3.500v7h-8" /><path d="M7 20v-4h2v4" /></>
    : <><path d="M3 11.500L12 4l9 7.500M5.500 10v10h13V10" /><path d="M10 20v-6h4v6" /></>}
</svg>;
export const Bell = () => <svg viewBox="0 0 24 24" width="22" height="22" className="bell" role="img" aria-label="This week"><path d="M12 2.500a2 2 0 0 1 2 2v.6l5.500 4.700V17H21v2.500H3V17h1.500V9.800L10 5.100v-.6a2 2 0 0 1 2-2z" fill="#ffc531" stroke="#14324a" strokeWidth="1.700" strokeLinejoin="round" /><circle cx="12" cy="20.500" r="1.900" fill="#c4452f" /></svg>;
export const Say = ({ advice }: { advice: Advice }) => <span className="say" data-advice={advice}>{ADVICE[advice]}</span>;
export const lineName = (l: string) => LINES[l as keyof typeof LINES] ?? "Not clear";
export const when = (days: number) => (days === 0 ? "today" : days > 0 ? `in ${many(days, "day")}` : `${many(-days, "day")} ago`);
export const stake = (r: Renewal) => (r.f.dollars.high > 0 ? `${span(r.f.dollars.low, r.f.dollars.high)} more` : r.f.dollars.low < 0 ? `${dollars(-r.f.dollars.low)} less` : r.waiting.length ? "Not known yet" : "No change listed");
export function Row({ r, who, names }: { r: Renewal; who?: string; names: Map<string, string> }) {
  const p = r.p, worker = p.worker_id ? names.get(p.worker_id) : undefined;
  return <li data-advice={r.f.advice} data-week={r.week || undefined}>
    <span className="r-who"><LineIcon line={p.line} /><span><a href={`/app/renewals/${p.id}`}>{p.client}</a><small>{lineName(p.line)}, {r.carrier}</small></span></span>
    <span className="r-day"><b>{shortDay(p.renews).replace(/, \d+$/, "")}</b><small>{when(r.days)}</small></span>
    <span className="r-pct"><b>{r.f.advice === "unknown" || (r.waiting.length > 0 && !r.own.length) ? "?" : rangeWords(r.f.range)}</b><small>filed average</small></span>
    <span className="r-usd"><b>{r.f.advice === "unknown" ? "Not known" : stake(r)}</b><small>on {dollars(p.premium)}</small></span>
    <span className="r-say">{r.week && <Bell />}<Say advice={r.f.advice} /><small>{who ?? (worker ? `With ${worker}` : r.f.why)}</small></span>
  </li>;
}
export { longDay, many, shortDay };

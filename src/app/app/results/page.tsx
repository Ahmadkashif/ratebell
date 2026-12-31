import type { Metadata } from "next";
import { pct, rangeWords } from "@/engine/forecast";
import { board, results } from "@/product/desk";
import { OUTCOMES } from "@/product/types";
import { dollars, many, shortDay } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Results" };
const AGAINST = { in: "Within the filed range", above: "Higher than filed", below: "Lower than filed" };
export default async function Page() {
  const ws = await pageWorkspace(), all = results(board(ws)), n = (o: string) => all.filter((x) => x.r.p.outcome === o).length, real = all.filter((x) => x.real !== null && x.against);
  if (!all.length) return <><h1>Results</h1><p className="lead">Closed renewals show up here, with what the filing said and what the client really paid.</p><p>Close one from its page. Or add next month&apos;s renewal list, and we close those that stayed.</p><p><a className="button" href="/app">Go to renewals</a></p></>;
  const max = Math.max(10, ...real.map((x) => Math.max(Math.abs(x.real!), x.r.f.range.high)));
  return <><div className="head"><h1>{many(all.length, "renewal")} closed</h1><a className="button second" href="/api/results" download>Download for Excel</a></div>
    <ul className="ends">{Object.entries(OUTCOMES).map(([k, w]) => <li key={k} data-end={k} style={{ flexGrow: Math.max(n(k), 0.6) }}><b>{n(k)}</b>{w}</li>)}</ul>
    {real.length > 0 && <section aria-labelledby="v"><h2 id="v">Filed average against the real change</h2><p>{real.filter((x) => x.against === "in").length} of {real.length} landed within one point of the filed range. Clients differ, so many won&apos;t.</p>
      <ul className="versus"><li aria-hidden="true" className="axis"><span /><span><i>0%</i><i>{Math.round(max)}%</i></span></li>{real.slice(0, 40).map((x) => { const at = (v: number) => `${Math.min(100, Math.max(0, (v / max) * 100))}%`, f = x.r.f.range; return <li key={x.r.p.id}><span><a href={`/app/renewals/${x.r.p.id}`}>{x.r.p.client}</a><small>{x.r.carrier}</small></span><span className="track" role="img" aria-label={`Filed ${rangeWords(f)}, really ${pct(x.real!)}. ${AGAINST[x.against!]}`}><i className="filed" style={{ left: at(f.low), width: `max(6px, calc(${at(f.high)} - ${at(f.low)}))` }} /><i className="really" style={{ left: at(x.real!) }} /></span><span className="nums">filed {rangeWords(f)}<b>paid {pct(x.real!)}</b></span></li>; })}</ul><p className="key2"><span className="filed" /> filed average <span className="really" /> what the client&apos;s premium did</p></section>}
    <section aria-labelledby="l"><h2 id="l">All closed renewals</h2><div className="wide" tabIndex={0} role="region" aria-label="Closed renewals"><table><thead><tr><th scope="col">Renewed</th><th scope="col">Client</th><th scope="col">Carrier</th><th scope="col">Before</th><th scope="col">After</th><th scope="col">How it ended</th></tr></thead><tbody>{all.slice(0, 300).map(({ r }) => <tr key={r.p.id}><td>{shortDay(r.p.renews)}</td><td><a href={`/app/renewals/${r.p.id}`}>{r.p.client}</a></td><td>{r.carrier}</td><td>{dollars(r.p.premium)}</td><td>{r.p.final_premium ? dollars(r.p.final_premium) : "Not noted"}</td><td>{r.p.outcome === "moved" ? `Moved to ${r.p.moved_to}` : OUTCOMES[r.p.outcome!]}{r.p.by_list ? ", from your list" : ""}</td></tr>)}</tbody></table></div></section></>;
}

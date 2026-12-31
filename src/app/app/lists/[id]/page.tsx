import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { FixForm } from "@/client/desk";
import { pct } from "@/engine/forecast";
import { SOURCES, stateName } from "@/engine/ratesheet";
import { filingsIn, getReport } from "@/product/desk";
import type { FilingRow, ReportRow } from "@/product/types";
import { lineName } from "@/product/view";
import { calm, longDay, many, shortDay } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Rate list" };
const SHOW = 100;
function One({ f }: { f: FilingRow }) {
  const also = JSON.parse(f.also) as string[], change = f.pct;
  return <li data-off={f.off || undefined}><div className="f-line"><span><b>{calm(f.company)}</b><small>{f.number}{also.length > 0 && `, also ${also.map(calm).join(", ")}`}</small></span><span>{lineName(f.line)}</span><span className="f-pct" data-up={(change ?? 0) > 0 || undefined}>{change === null ? "No figure" : pct(change)}</span><span>{f.renew ? <>Renewals from {shortDay(f.renew)}</> : "No renewal date"}</span></div>
    {f.look && !f.off && <p className="note">{f.look}</p>}{f.note && <p className="quote">{f.note}</p>}
    <details open={!!f.look && !f.off}><summary>{f.look ? "Say what it is" : "Correct or switch off"}</summary><FixForm id={f.id} line={f.line} pct={f.pct} renew={f.renew} /><Do path={`/api/filings/${f.id}`} method="PATCH" body={{ off: !f.off }}>{f.off ? "Use this filing again" : "Don't use this filing"}</Do></details></li>;
}
export default async function Page({ params, searchParams }: PageProps<"/app/lists/[id]">) {
  const ws = await pageWorkspace(), { id } = await params, q = await searchParams; let l: ReportRow; try { l = getReport(ws, id); } catch { notFound(); }
  const all = filingsIn(ws, id).sort((a, b) => Number(!!b.look && !b.off) - Number(!!a.look && !a.off)), find = typeof q.find === "string" ? q.find.trim().slice(0, 80) : "", hits = find ? all.filter((f) => `${f.company} ${f.also} ${f.number}`.toLowerCase().includes(find.toLowerCase())) : all, shown = q.all === "1" ? hits : hits.slice(0, SHOW), odd = JSON.parse(l.odd) as string[];
  return <><p className="crumb"><a href="/app/lists">Rate lists</a></p><h1>{l.name}</h1>
    <p>{stateName(l.state)}. {many(all.length, "filing")}{l.from_day && l.to_day && `, ${longDay(l.from_day)} to ${longDay(l.to_day)}`}. {l.skipped > 0 && `${many(l.skipped, "filing")} for other lines left out.`} Added by {l.by_name}.</p>
    <p className="go">{l.file_id && <a className="button second" href={`/api/files/${l.file_id}`} download>Open the state&apos;s PDF</a>}{SOURCES[l.state] && (l.kind === "serff" || l.kind === "mississippi") && <a href={SOURCES[l.state]!.page} rel="noreferrer">Where the state publishes it</a>}</p>
    {odd.length > 0 && <details className="fold"><summary>{many(odd.length, "line")} we could not read</summary><ul>{odd.map((o, i) => <li key={i}>{o}</li>)}</ul></details>}
    {all.length > 12 && <form className="find" role="search"><label htmlFor="find">Find a company or filing number</label><input id="find" name="find" type="search" defaultValue={find} /><button>Find</button></form>}
    {shown.length ? <ul className="filings">{shown.map((f) => <One key={f.id} f={f} />)}</ul> : <p>Nothing with &quot;{find}&quot; in this list.</p>}
    {shown.length < hits.length && <p><a className="button second" href={`/app/lists/${id}?all=1${find ? `&find=${encodeURIComponent(find)}` : ""}`}>Show all {hits.length}</a></p>}</>;
}

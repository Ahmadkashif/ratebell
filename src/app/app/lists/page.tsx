import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { NoticeForm, PdfForm, SheetForm } from "@/client/desk";
import { SOURCES, stateName } from "@/engine/ratesheet";
import { companies, filingsIn, reports, setupOf } from "@/product/desk";
import { calm, longDay, many } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Rate lists" };
const KIND = { serff: "State report", mississippi: "State bulletin", table: "Spreadsheet", typed: "Typed notice" };
export default async function Page() {
  const ws = await pageWorkspace(), lists = reports(ws), home = setupOf(ws).state;
  return <><h1>Rate lists</h1><p className="lead">What insurers told the state about their prices. A newer list updates the older one, and your corrections stay.</p>
    {lists.length > 0 && <ul className="lists">{lists.map((l) => { const f = filingsIn(ws, l.id), look = f.filter((x) => x.look && !x.off).length; return <li key={l.id}><span><a href={`/app/lists/${l.id}`}>{l.name}</a><small>{stateName(l.state)}. {KIND[l.kind]}{l.to_day ? `, up to ${longDay(l.to_day)}` : ""}</small></span><span>{many(f.length, "filing")}{look > 0 && <em>{look} to look at</em>}</span><Do path={`/api/lists/${l.id}`} method="DELETE" confirm={`Delete ${l.name} and its filings?`}>Delete</Do></li>; })}</ul>}
    <section id="add" aria-labelledby="a"><h2 id="a">Add a list</h2>
      <div className="ways"><details open><summary>The state&apos;s own PDF</summary><div className="pair"><PdfForm /><div><h3>Where to get it</h3><ul>{Object.entries(SOURCES).map(([s, x]) => <li key={s}><a href={x.page} rel="noreferrer">{stateName(s)}</a>: {x.what}</li>)}</ul><p>For Oklahoma, add both reports: home and auto.</p></div></div></details>
        <details><summary>A spreadsheet, for any state</summary><SheetForm kind="rates" state={home} sample="sample-rate-changes.csv" /></details>
        <details><summary>One notice from a carrier</summary><p>When a carrier writes to its agents about a rate change, type it in here.</p><NoticeForm state={home} names={companies(ws).map((c) => calm(c.name))} /></details></div></section></>;
}

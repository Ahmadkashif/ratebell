import type { Metadata } from "next";
import { Do } from "@/client/account-forms";
import { AddCarrierForm, LinkForm } from "@/client/desk";
import { LINES } from "@/engine/forecast";
import { key } from "@/engine/carriers";
import { stateName } from "@/engine/ratesheet";
import { companies, linked, type Linked, setupOf } from "@/product/desk";
import { calm, many } from "@/product/words";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Carriers" };
export default async function Page() {
  const ws = await pageWorkspace(), cs = linked(ws), known = companies(ws).sort((a, b) => a.name.localeCompare(b.name)), home = setupOf(ws).state, count = new Map(known.map((k) => [key(k.name), k.filings]));
  const states = [...new Set([home, ...cs.flatMap((c) => c.places.map((p) => p.slice(0, 2)))])], choices = states.flatMap((s) => Object.entries(LINES).map(([l, n]) => ({ at: `${s}/${l}`, say: states.length > 1 ? `${n}, ${stateName(s)}` : n }))), all = known.map((k) => ({ name: k.name, say: calm(k.name), why: "", count: k.filings }));
  const waiting = cs.filter((c) => !c.checked_by || c.fresh.length), rest = cs.filter((c) => !waiting.includes(c));
  const form = (c: Linked) => <LinkForm id={c.id} name={c.name} checked={!!c.checked_by && !c.fresh.length} on={c.names} own={c.own} places={c.places} choices={choices} all={all} offers={c.offers.map((o) => ({ name: o.name, say: calm(o.name), why: o.why, count: count.get(key(o.name)) ?? 0 }))} />;
  return <><h1>Carriers</h1><p className="lead">The state lists legal company names. Say once which of them is each of your carriers. One group often has several companies, so tick each one that writes for you.</p>
    {!known.length && <p className="note">There are no companies to match yet. <a href="/app/lists#add">Add a rate list first</a></p>}
    {known.length > 0 && waiting.map((c) => <section key={c.id} className="match" aria-labelledby={`c-${c.id}`}><div><h2 id={`c-${c.id}`}>{c.name}</h2><p>{c.renewals ? many(c.renewals, "renewal") : "No renewals in your list"}</p>{c.checked_by && c.fresh.length > 0 && <p><b>New in the lists:</b> {c.fresh.map(calm).join(", ")}</p>}</div>{form(c)}</section>)}
    {(rest.length > 0 || !known.length) && <ul className="lists folks">{(known.length ? rest : cs).map((c) => <li key={c.id}><details><summary><span>{c.name}<small>{c.names.length ? c.names.map(calm).join(", ") : c.checked_by ? "Not in the lists" : "Not matched yet"}</small></span></summary><p>{c.renewals ? many(c.renewals, "renewal") : "No renewals in your list"}. {c.checked_by && `Matched by ${c.checked_by === "Same name" ? "its exact name" : c.checked_by}.`}</p>{known.length > 0 && form(c)}{!c.renewals && <Do path={`/api/carriers/${c.id}`} method="DELETE" confirm={`Delete ${c.name}?`}>Delete</Do>}</details></li>)}</ul>}
    <section aria-labelledby="n"><h2 id="n">Add a carrier you can quote with</h2><p>A carrier without renewals in your list still counts when we look for one that filed less.</p><AddCarrierForm state={home} /></section></>;
}

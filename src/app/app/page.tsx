import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { board, linked, members, reports } from "@/product/desk";
import { stateName } from "@/engine/ratesheet";
import { ADVICE, BOXES, type Box, type Renewal } from "@/product/types";
import { lineName, Row } from "@/product/view";
import { addDays, dollars, longDay, many, shortDay } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";
export const metadata: Metadata = { title: "Renewals" };
const SHOW = 60, KINDS = ["shop", "call", "check", "leave", "unknown"] as const;
const byStake = (a: Renewal, b: Renewal) => Number(b.week) - Number(a.week) || b.f.dollars.low - a.f.dollars.low || a.days - b.days;
export default async function Page({ searchParams }: PageProps<"/app">) {
  const ws = await pageWorkspace(), q = await searchParams, rows = board(ws), names = new Map(members(ws).map((m) => [m.id, m.name])), lists = reports(ws), cs = linked(ws);
  const box: Box = typeof q.box === "string" && q.box in BOXES ? (q.box as Box) : "todo", week = typeof q.week === "string" && /^(?:\d|1[0-2])$/.test(q.week) ? +q.week : null, all = q.all === "1", day = today(ws);
  if (!rows.length) return <Start lists={lists.length > 0} />;
  const open = rows.filter((r) => r.days >= 0 && !r.p.outcome), weeks = Array.from({ length: 13 }, (_, i) => { const mine = open.filter((r) => Math.floor(r.days / 7) === i); return { i, from: addDays(day, i * 7), n: mine.length, by: KINDS.map((k) => mine.filter((r) => r.f.advice === k).length) }; }), top = Math.max(1, ...weeks.map((w) => w.n));
  const mine = rows.filter((r) => (week === null ? r.box === box : r.days >= 0 && Math.floor(r.days / 7) === week && !r.p.outcome)).sort(week === null && box === "todo" ? byStake : box === "done" ? (a, b) => b.days - a.days : (a, b) => a.days - b.days), shown = all ? mine : mine.slice(0, SHOW);
  const todo = rows.filter((r) => r.box === "todo"), picks = todo.filter((r) => r.week), blind = picks.filter((r) => r.waiting.length).length, less = picks.reduce((n, r) => n + r.f.dollars.low, 0), ask = cs.filter((c) => c.renewals && !c.checked_by), fresh = cs.filter((c) => c.fresh.length);
  const places = [...new Set(rows.filter((r) => r.days >= 0).map((r) => r.p.state))], gaps = [...new Set(rows.filter((r) => r.days >= 0 && r.f.why.startsWith("No list")).map((r) => `${stateName(r.p.state)} (${lineName(r.p.line).toLowerCase()})`))], old = places.filter((s) => { const to = lists.filter((l) => l.state === s && l.to_day).map((l) => l.to_day!).sort().at(-1); return to && to < addDays(day, -45); });
  const link = (b: Box) => `/app?box=${b}`;
  return <>
    <div className="head"><h1>{picks.length ? `${many(picks.length, "renewal")} to work on this week` : "Nothing to act on right now"}</h1><p className="go"><a className="button second" href="/app/book">Add renewals</a><a className="button second" href="/app/lists#add">Add a rate list</a></p></div>
    {picks.length > 0 && <p className="lead">{less > 0 && `If the filed averages held, these clients would pay ${dollars(less)} more.`} {blind > 0 && `${many(blind, "renewal")} here ${blind === 1 ? "has" : "have"} a filing that a person must read first.`} {todo.length > picks.length && `${todo.length - picks.length} more are waiting behind them.`}</p>}
    {ask.length > 0 && <p className="note"><a href="/app/carriers">Match {many(ask.length, "carrier")} to the state&apos;s list</a>. Until then we can&apos;t tell for {many(ask.reduce((n, c) => n + c.renewals, 0), "renewal")}.</p>}
    {fresh.length > 0 && <p className="note">A new company with a name like {fresh[0]!.name} is in the lists. <a href="/app/carriers">Check whether it is theirs</a></p>}
    {gaps.length > 0 && <p className="note">No rate list yet for {gaps.join(", ")}. <a href="/app/lists#add">Add one</a></p>}
    {old.length > 0 && <p className="note">The list for {old.map(stateName).join(", ")} is more than 45 days old. <a href="/app/lists#add">Add a newer one</a></p>}
    <section className="weeks" aria-labelledby="w"><div className="head"><h2 id="w">The next 13 weeks</h2><ul className="key">{KINDS.map((k) => <li key={k} data-advice={k}>{ADVICE[k]}</li>)}</ul></div>
      <ol>{weeks.map((w) => <li key={w.i}><a href={week === w.i ? "/app" : `/app?week=${w.i}`} aria-current={week === w.i ? "true" : undefined}><span className="bar" style={{ "--h": w.n / top } as CSSProperties}>{KINDS.map((k, i) => w.by[i]! > 0 && <i key={k} data-advice={k} style={{ flexGrow: w.by[i] }} />)}</span><b aria-hidden={!w.n || undefined}>{w.n || ""}</b><small>{shortDay(w.from).replace(/, \d+$/, "")}</small><span className="unseen">{w.n ? ` week, ${many(w.n, "renewal")}: ${KINDS.map((k, i) => (w.by[i] ? `${w.by[i]} ${ADVICE[k].toLowerCase()}` : "")).filter(Boolean).join(", ")}` : " week, no renewals"}</span></a></li>)}</ol></section>
    <nav className="boxes" aria-label="Which renewals">{(Object.keys(BOXES) as Box[]).map((b) => <a key={b} href={link(b)} aria-current={week === null && box === b ? "page" : undefined}>{BOXES[b]} <span>{rows.filter((r) => r.box === b).length.toLocaleString("en-US")}</span></a>)}</nav>
    <div className="head"><h2>{week === null ? BOXES[box] : `Renewing in the week from ${longDay(weeks[week]!.from)}`}</h2><p className="go">{week === null && mine.length > 0 && <a href={`/api/renewals?as=xlsx&box=${box}`} download>Download these for Excel</a>}{week === null && box === "todo" && picks.length > 0 && <a href="/api/renewals?as=xlsx&week=1" download>Download this week&apos;s</a>}{week !== null && <a href="/app">Show all weeks</a>}</p></div>
    {mine.length ? <ul className="rows">{shown.map((r) => <Row key={r.p.id} r={r} names={names} who={box === "done" && week === null ? endWords(r) : undefined} />)}</ul> : <p>{EMPTY[week === null ? box : "later"]}</p>}
    {shown.length < mine.length && <p><a className="button second" href={`${week === null ? `/app?box=${box}` : `/app?week=${week}`}&all=1`}>Show all {mine.length.toLocaleString("en-US")}</a></p>}
  </>;
}
const endWords = (r: Renewal) => (r.p.outcome === "moved" ? `Moved to ${r.p.moved_to}` : r.p.outcome === "left" ? "Left the agency" : r.p.final_premium ? `Stayed, now ${dollars(r.p.final_premium)}` : "Stayed");
const EMPTY: Record<Box, string> = { todo: "No renewal passes your marks right now. Add the next rate list when it comes out, or change your rules in Settings.", working: "Nobody has taken a renewal yet. Open one and choose what to do.", ended: "Nothing to close. Renewals you worked on show up here once their date has passed.", later: "Nothing here.", quiet: "Nothing here.", done: "No renewal is closed yet." };
function Start({ lists }: { lists: boolean }) {
  return <><h1>Find out who is about to be hit</h1><p className="lead">Three things, and you have your first list. It takes one renewal list and one rate list.</p>
    <ol className="first"><li><h2>Add your renewals</h2><p>Export them from your agency system as CSV or Excel. Six columns are enough: client, policy number, carrier, line, renewal date and premium.</p><p><a className="button" href="/app/book">Add renewals</a></p></li>
      <li><h2>{lists ? "Rate list added" : "Add the state's rate list"}</h2><p>Oklahoma and Mississippi publish theirs as a PDF that we read as it is. For another state, use a spreadsheet or type in a carrier&apos;s notice.</p><p><a className="button second" href="/app/lists#add">{lists ? "See your lists" : "Add a rate list"}</a></p></li>
      <li><h2>Match your carriers</h2><p>States use legal names, and you use short ones. We suggest which belong together, and you say yes.</p></li></ol>
    <p>No list at hand? Both pages have a made-up one to try.</p></>;
}

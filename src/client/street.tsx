"use client";
import { type CSSProperties, type PointerEvent, useRef, useState } from "react";
import type { Filing } from "@/engine/filings";
import { forecast, pct } from "@/engine/forecast";
import { addDays, dollars, longDay, many, shortDay } from "@/product/words";

const FIRST = "2027-01-01", SPAN = 181, MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"], STARTS = [0, 31, 59, 90, 120, 151];
type Who = "lark" | "elms"; const NAME: Record<Who, string> = { lark: "Larkspur Lane", elms: "Nine Elms" };
const STREET: { who: string; by: Who; day: number; now: number; kind: "gable" | "tall" | "low" | "car" | "twin" }[] = [
  { who: "Alma", by: "lark", day: 14, now: 1890, kind: "gable" }, { who: "Ben", by: "elms", day: 39, now: 2140, kind: "tall" }, { who: "Carol", by: "lark", day: 65, now: 2480, kind: "low" }, { who: "Dana", by: "lark", day: 90, now: 1640, kind: "car" },
  { who: "Elio", by: "elms", day: 115, now: 1980, kind: "gable" }, { who: "Faye", by: "lark", day: 140, now: 3140, kind: "twin" }, { who: "Gus", by: "elms", day: 165, now: 1330, kind: "car" },
];
const INK = "#14324a", DOOR: Record<Who, string> = { lark: "#b93d28", elms: "#2b6a99" }, line = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
const Win = ({ x, y, w = 20, h = 22 }: { x: number; y: number; w?: number; h?: number }) => <><rect x={x} y={y} width={w} height={h} fill="#fff" {...line} strokeWidth="2.500" /><path d={`M${x + w / 2} ${y}v${h}`} {...line} strokeWidth="2" /></>;
/** What stands on the street: a home or a car, with the carrier's colour on the door. */
export function Lot({ kind, by }: { kind: (typeof STREET)[number]["kind"]; by: Who }) {
  const c = DOOR[by];
  return <svg viewBox="0 0 160 150" aria-hidden="true">
    {kind === "gable" && <><path d="M108 30V14h14v28" fill="#d8a58f" {...line} /><path d="M24 72h112v76H24z" fill="#fbf3df" {...line} /><path d="M12 76L80 20l68 56z" fill="#7d94a6" {...line} /><rect x="68" y="100" width="26" height="48" fill={c} {...line} /><Win x={36} y={92} /><Win x={106} y={92} /><circle cx="80" cy="54" r="8" fill="#fff" {...line} strokeWidth="2.500" /></>}
    {kind === "tall" && <><path d="M34 50h92v98H34z" fill="#dce9d5" {...line} /><path d="M24 52l22-34h68l22 34z" fill="#53708a" {...line} /><rect x="68" y="106" width="24" height="42" fill={c} {...line} /><Win x={44} y={64} /><Win x={96} y={64} /><Win x={42} y={108} w={18} /><Win x={100} y={108} w={18} /></>}
    {kind === "low" && <><path d="M12 92h136v56H12z" fill="#f4d9b8" {...line} /><path d="M4 94l24-34h104l24 34z" fill="#a4604e" {...line} /><rect x="30" y="106" width="24" height="42" fill={c} {...line} /><Win x={72} y={106} w={56} h={22} /></>}
    {kind === "twin" && <><path d="M12 78h70v70H12z" fill="#f2e3f0" {...line} /><path d="M4 82l43-46 43 46z" fill="#6e5f86" {...line} /><path d="M82 96h66v52H82z" fill="#e4d2e2" {...line} /><path d="M78 98l16-24h48l14 24z" fill="#6e5f86" {...line} /><rect x="34" y="104" width="26" height="44" fill={c} {...line} /><rect x="94" y="110" width="44" height="38" fill="#fff" {...line} /><path d="M94 122h44M94 134h44" {...line} strokeWidth="2" /></>}
    {kind === "car" && <><path d="M10 130v-26l22-8 22-28h50l24 28 22 8v26z" fill={c} {...line} /><path d="M46 96l16-19h16v19zM86 77h15l16 19H86z" fill="#e8f5fb" {...line} strokeWidth="2.500" /><circle cx="42" cy="130" r="15" fill="#33495a" {...line} /><circle cx="42" cy="130" r="5" fill="#fff" /><circle cx="118" cy="130" r="15" fill="#33495a" {...line} /><circle cx="118" cy="130" r="5" fill="#fff" /></>}
  </svg>;
}
const Ring = () => <svg viewBox="0 0 48 44" className="ring" aria-hidden="true"><path d="M24 5a3.500 3.500 0 0 1 3.500 3.500v1.300L38 19v11h3v5H7v-5h3V19l10.500-9.200V8.500A3.500 3.500 0 0 1 24 5z" fill="#ffc531" {...line} /><circle cx="24" cy="38" r="3.500" fill="#c4452f" /><path d="M3 20c0-5 2-9 5-12M45 20c0-5-2-9-5-12" fill="none" {...line} strokeWidth="2.500" /></svg>;
export function Street() {
  const [from, setFrom] = useState(50), [rise, setRise] = useState(18), [who, setWho] = useState<Who>("lark"), lane = useRef<HTMLDivElement>(null), held = useRef(false);
  const other: Who = who === "lark" ? "elms" : "lark", filed = (company: string, d: string, p: number): Filing => ({ company, also: [], number: "", line: "home", fresh: d, renew: d, pct: p, note: "" });
  const list = STREET.map((s) => { const renews = addDays(FIRST, s.day); return { ...s, renews, f: forecast({ renews, term: 12, premium: s.now }, s.by === who ? [filed(NAME[who], addDays(FIRST, from), rise)] : [filed(NAME[other], FIRST, 4)], [{ name: NAME[s.by === "lark" ? "elms" : "lark"], filings: s.by === who ? [filed(NAME[other], FIRST, 4)] : [] }], FIRST) }; });
  const mine = list.filter((s) => s.by === who), hit = mine.filter((s) => s.f.range.high !== 0), first = hit[0], more = hit.reduce((n, s) => n + s.f.dollars.high, 0), shop = hit.filter((s) => s.f.advice === "shop");
  const move = (e: PointerEvent) => { if (!held.current || !lane.current) return; const b = lane.current.getBoundingClientRect(); setFrom(Math.max(0, Math.min(SPAN - 1, Math.round(((e.clientX - b.left) / b.width) * SPAN)))); };
  return <div className="street">
    <div className="dials"><fieldset><legend>Who raises prices?</legend>{(["lark", "elms"] as const).map((w) => <label key={w}><input type="radio" name="who" checked={who === w} onChange={() => setWho(w)} /><i style={{ background: DOOR[w] }} />{NAME[w]}</label>)}</fieldset>
      <label>Filed average <b>{pct(rise)}</b><input type="range" min={-10} max={40} value={rise} onChange={(e) => setRise(+e.target.value)} aria-valuetext={`${rise} percent`} /></label><label>For renewals from <b>{longDay(addDays(FIRST, from)).replace(/, \d+$/, "")}</b><input type="range" min={0} max={SPAN - 1} value={from} onChange={(e) => setFrom(+e.target.value)} aria-valuetext={longDay(addDays(FIRST, from)).replace(/, \d+$/, "")} /></label></div>
    <div className="lane" ref={lane} aria-hidden="true" onPointerMove={move} onPointerUp={() => (held.current = false)} onPointerCancel={() => (held.current = false)}>
      <div className="after" style={{ left: `${(from / SPAN) * 100}%` }} /><div className="grass" /><div className="road" />
      {STARTS.map((d, i) => <span key={d} className="month" style={{ left: `${(d / SPAN) * 100}%` }}>{MONTHS[i]}</span>)}
      {list.map((s) => <div key={s.who} className="lot" data-hit={s.f.dollars.high !== 0 && s.by === who ? "" : undefined} style={{ left: `${(s.day / SPAN) * 100}%` }}>{s.by === who && s.f.advice === "shop" && <Ring />}<Lot kind={s.kind} by={s.by} /><b>{dollars(s.now + (s.by === who ? s.f.dollars.high : 0))}</b><small><span>{s.who}, </span>{shortDay(s.renews).replace(/, \d+$/, "")}</small></div>)}
      <div className="sign" style={{ left: `${(from / SPAN) * 100}%` } as CSSProperties} onPointerDown={(e) => { held.current = true; e.currentTarget.parentElement!.setPointerCapture(e.pointerId); }}><span><b>{pct(rise)}</b></span><i /></div>
    </div>
    <p className="told" role="status">{!first ? <><b>Nobody on this street is touched.</b> Every {NAME[who]} client renews before the change starts, or the change is zero.</> : <><b>{hit.length} of {many(mine.length, `${NAME[who]} client`)} {hit.length === 1 ? "renews" : "renew"} after the sign.</b> At the filed average they&apos;d pay {dollars(Math.abs(more))} {more < 0 ? "less" : "more"} a year. {shop.length ? <>Ratebell rings for {shop.length === 1 ? shop[0]!.who : `${shop.slice(0, -1).map((s) => s.who).join(", ")} and ${shop.at(-1)!.who}`}: {NAME[other]} filed only +4%, so a quote there is worth asking for.</> : rise < 10 ? "That is under a 10% mark, so no bell." : "The gap to the other carrier is too small, so no bell."}</>}</p>
  </div>;
}

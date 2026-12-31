"use client";
import { useState } from "react";
import Link from "next/link";
const STEPS = [200, 400, 600, 800, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 8000, 10000, 15000, 20000, 25000], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type P = { id: string; name: string; monthly: number; renewals: number; people: number };
/** A wall calendar that fills with houses as the book grows. Each house is 50 renewals. */
export function Months({ plans }: { plans: P[] }) {
  const [at, setAt] = useState(6), n = STEPS[at]!, fit = plans.find((p) => p.renewals >= n)!, houses = Math.round(n / 50);
  return <><div className="book"><p><label htmlFor="book">Personal policies in your agency</label><output htmlFor="book">{n.toLocaleString("en-US")}</output><input id="book" type="range" min={0} max={STEPS.length - 1} value={at} onChange={(e) => setAt(+e.target.value)} aria-valuetext={`${n.toLocaleString("en-US")} policies`} /></p>
    <ol aria-hidden="true">{M.map((m, i) => <li key={m}><b>{m}</b><span>{Array.from({ length: Math.floor((houses * (i + 1)) / 12) - Math.floor((houses * i) / 12) }, (_, k) => <svg key={k} viewBox="0 0 20 20"><path d="M2 10l8-7 8 7v8H2z" /></svg>)}</span></li>)}</ol><p className="unit">Each house stands for 50 renewals in a year.</p></div>
    <ul className="plans">{plans.map((p) => <li key={p.id} data-on={p.id === fit.id || undefined}><h2>{p.name}</h2><p className="price">${p.monthly}<small> a month</small></p><p>Up to {p.renewals.toLocaleString("en-US")} renewals ahead<br />{p.people} people</p><p><Link className={p.id === fit.id ? "button" : "button second"} href="/sign-up">{p.id === fit.id ? `${p.name} fits. Start free` : "Start free"}</Link></p></li>)}</ul></>;
}

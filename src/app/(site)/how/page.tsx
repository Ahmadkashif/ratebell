import type { Metadata } from "next";
import Image from "next/image";
import carriers from "../../../../public/shots/carriers.webp";
import letter from "../../../../public/shots/letter.webp";
import one from "../../../../public/shots/one.webp";
import results from "../../../../public/shots/results.webp";
import { Start } from "@/client/start";
export const metadata: Metadata = { title: "How it works", description: "From two lists to a week of work: add renewals, add the state's rate list, match carriers, decide, write, close." };
const STEPS = [
  { t: "Bring two lists", p: "Your renewal list comes from your agency system as CSV or Excel. The rate list comes from the state. Oklahoma and Mississippi publish a PDF, and we read it as it is. You check the columns before anything is saved." },
  { t: "Say who is who", p: "You write “Larkspur”. The state writes “Larkspur Lane Mutual Insurance Company”. We suggest the matches, and you tick the right ones. You do this once for each carrier.", img: carriers, alt: "A carrier waiting to be matched, with two company names from the state's list to tick." },
  { t: "Open a renewal", p: "You see the filing, the date it starts, the money at stake and what your other carriers filed. If two filings may apply, you get a range, and you leave out the one that isn't this policy's.", img: one, alt: "One renewal: re-shop, now 5,120 dollars, 6,062 if the filed average held, with the filing and the other carriers below." },
  { t: "Decide, and tell the client", p: "Re-shop it, call, or leave it. Hand it to a colleague. The letter is written for you and names the filing. You change what you like, then save it as PDF or open it in your own email.", img: letter, alt: "A letter to a client that names the filing and says it is an average." },
  { t: "See how it ended", p: "Close a renewal by hand, or add next month's list and we close those that stayed. Then you see the filed average beside what the client really paid.", img: results, alt: "Closed renewals with a line for each that shows the filed average and the real change." },
];
export default function Page() {
  return <div className="how"><h1>Two lists in, one week of work out</h1><ol className="route">{STEPS.map((s) => <li key={s.t}><div><h2>{s.t}</h2><p>{s.p}</p></div>{s.img ? <Image src={s.img} alt={s.alt} sizes="(min-width: 60rem) 44rem, 90vw" /> : <div className="two-lists" aria-hidden="true"><p>Client, policy, carrier, line, date, premium<b>Your renewals</b></p><p>Company, line, percent, start date<b>The state&apos;s list</b></p></div>}</li>)}</ol><p className="go"><Start /></p></div>;
}

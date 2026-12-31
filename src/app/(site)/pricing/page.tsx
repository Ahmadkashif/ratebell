import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Months } from "@/client/months";
export const metadata: Metadata = { title: "Pricing", description: "From $79 a month, by the number of renewals ahead. 14 days free, no card." };
export default function Page() {
  return <div className="pricing"><h1>You pay by the size of your book</h1><Months plans={product.plans.map((p) => ({ id: p.id, name: p.name, monthly: p.monthly, renewals: p.limits.renewals!, people: p.limits.members }))} />
    <dl className="asks"><dt>What is in every plan?</dt><dd>Everything: the list reader, all lines and states, letters, results and exports. Plans differ in size only.</dd><dt>What counts as a renewal?</dt><dd>A policy with a renewal date from a month ago onward. Older ones stay in your history and don&apos;t count.</dd><dt>And six-month auto policies?</dt><dd>Only the next renewal counts, unless your list has both.</dd><dt>What is free?</dt><dd>14 days with up to 5,000 renewals and ten people. No card.</dd><dt>And after that?</dt><dd>You can still read and download everything. Choose a plan to make changes.</dd><dt>Over 25,000 renewals?</dt><dd><Link href="/contact">Write to us</Link> with the number.</dd><dt>Can we stop?</dt><dd>Any month. The plan runs to the end of the month you paid for.</dd></dl></div>;
}

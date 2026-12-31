import type { Metadata } from "next";
import { SheetForm } from "@/client/desk";
import { setupOf } from "@/product/desk";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Add renewals" };
export default async function Page() {
  const ws = await pageWorkspace();
  return <><p className="crumb"><a href="/app">Renewals</a></p><h1>Add renewals</h1><p className="lead">Export your renewal list as CSV or Excel. You see how we read it before anything is saved.</p><SheetForm kind="book" state={setupOf(ws).state} sample="sample-renewals.csv" />
    <section className="pair" aria-label="About this list"><div><h2>What the list needs</h2><p>Client, policy number, carrier, line, renewal date and premium. State, term, contact and account manager help if you have them. Leave out everything else: no birth dates, licence numbers or claims.</p></div><div><h2>Adding it again</h2><p>Do it each month. The same policy and date is updated, not doubled. When a policy shows up with its next renewal date, we close the last one as stayed and note the new premium.</p></div></section></>;
}

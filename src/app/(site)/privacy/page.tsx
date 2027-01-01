// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What Ratebell keeps about your agency and its clients, who can see it, and how it is deleted." };
export default function Page() {
  return <div className="ruled"><h1>Privacy</h1><p className="lead">Your client list is here for one job: to compare it with rate filings. We don&apos;t sell it, share it with insurers, show ads or use trackers.</p>
    <h2>Before you add real clients</h2><p>Insurance agencies must protect client data under the Gramm-Leach-Bliley Act and their state&apos;s rules, and may need a written agreement with a company like us. <Link href="/contact">Write to us</Link> to ask for one. Leave out birth dates, licence numbers, Social Security numbers and claims. We don&apos;t need them.</p>
    <h2>What we keep</h2><ul><li>Your name, email address and a scrambled form of your password</li><li>Renewals: client, policy number, carrier, line, state, date, premium, and a contact and account manager if your list has them</li><li>Rate lists you add, your matches and your corrections</li><li>Choices, notes, how each renewal ended, and a history of who did what</li><li>The network address and browser type of each sign-in</li><li>Messages sent from our contact page</li></ul>
    <h2>Spreadsheets</h2><p>We read a spreadsheet in your browser and save only the columns you choose. We don&apos;t keep the file. A state&apos;s PDF is kept, so you can open it again.</p>
    <h2>Who can see it</h2><p>People in your workspace. Our emails leave out client names. Letters are never sent from here: you send them. Stripe handles cards, and we never see the number. The companies that host our servers and send our email handle data for us.</p>
    <h2>Taking it out or deleting it</h2><p>Download everything from Settings at any time. Once a renewal was closed, only an owner of the workspace can delete it or the rate lists it was judged on. Deleting a renewal, a list, a workspace or your account deletes its data from our live system straight away. Backups are overwritten later. Samples are deleted after 24 hours.</p>
    <h2>Cookies</h2><p>One, which keeps you signed in.</p></div>;
}

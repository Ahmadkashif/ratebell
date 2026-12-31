// DRAFT: a lawyer must review this page before launch. Tracked in STATUS.md.
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms", description: "The agreement for using Ratebell, in plain words." };
export default function Page() {
  return <div className="ruled"><h1>Terms</h1><p className="lead">By using Ratebell you agree to these terms.</p>
    <h2>What it is</h2><p>A tool that compares your renewals with rate changes insurers have filed. A filed change is an average. It isn&apos;t a quote, and it isn&apos;t advice to a client. It can miss a filing or read one wrong.</p>
    <h2>What you do</h2><p>Add only lists you may use. Check a filing before you act on it or write to a client about it. Keep to your state&apos;s rules and your carrier agreements. Make sure a client stays covered until a new policy is confirmed.</p>
    <h2>Your data</h2><p>It stays yours. You let us store it and show it to the people you choose.</p>
    <h2>Paying</h2><p>Plans are paid a month ahead and renew until you cancel. Cancel at any time and keep the plan until the month ends. We tell you before a price changes.</p>
    <h2>Ending</h2><p>You can delete your account at any time. We may close an account that breaks the law or puts people at risk, and will give you time to take your data out where we can.</p>
    <h2>Limits</h2><p>We work to keep the service right and running, but can&apos;t promise it will never be wrong or unavailable. Where the law allows, our responsibility is limited to what you paid us in the past year.</p></div>;
}

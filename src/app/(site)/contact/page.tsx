import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
export const metadata: Metadata = { title: "Contact", description: "Write to Ratebell about your account, a state's list or a line it reads wrong." };
export default function Page() { return <div className="contact"><div><h1>Write to us</h1><h2>Your state publishes a list</h2><p>Send the address of the page. We look at whether we can read it as it is.</p><h2>A filing we read wrong</h2><p>Send the filing number and what it should say.</p><h2>Please leave out clients</h2><p>We don&apos;t need names or policy numbers to help you.</p></div><ContactForm /></div>; }

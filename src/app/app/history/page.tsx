import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { zoneOf } from "@/server/zone";
export const metadata: Metadata = { title: "History" };
const says: Record<string, string> = { "workspace.zone": "changed the time zone", "workspace.created": "made the workspace", "workspace.exported": "downloaded the workspace", "file.added": "added a file", "file.deleted": "deleted a file", "setup.changed": "changed the rules", "list.added": "added a rate list", "list.deleted": "deleted a rate list", "filing.off": "switched off a filing", "filing.on": "switched on a filing", "filing.corrected": "corrected a filing", "carrier.added": "added a carrier", "carrier.linked": "matched a carrier", "carrier.deleted": "deleted a carrier", "book.added": "added a renewal list", "renewal.deleted": "deleted a renewal", "renewal.given": "gave a renewal to somebody", "renewal.shop": "chose to re-shop", "renewal.call": "chose to call", "renewal.leave": "chose to leave as it is", "renewal.reopened": "took a choice back", "renewal.note": "wrote a note", "renewal.skip": "left a filing out", "renewal.unskip": "put a filing back", "renewal.kept": "closed as stayed", "renewal.moved": "closed as moved", "renewal.left": "closed as lost", "renewal.unended": "took the end back", "renewal.changed": "loaded new details for a closed renewal", "letter.made": "made a letter" };
export default async function Page() {
  const ws = await pageWorkspace(), when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: zoneOf(ws).zone });
  return <><h1>History</h1><p>The last 200 changes. The full record, with every line as it was, is in the export.</p>
    <ul className="log">{history(ws.id, { count: 200 }).map((h) => <li key={h.id}><time dateTime={h.at}>{when.format(new Date(h.at))}</time> <b>{h.user_name}</b> {says[h.action] ?? h.action.replace(".", " ")}{h.subject && `: ${h.subject}`}{h.before && h.action === "renewal.unended" && <small>. It was: {h.before}.</small>}{h.before && h.action === "renewal.changed" && <small>. Before: {h.before}. Now: {h.after}.</small>}</li>)}</ul></>;
}

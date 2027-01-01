import { getRenewal, letterOf, setupOf } from "@/product/desk";
import { letterPdf } from "@/product/papers";
import { Letter } from "@/product/types";
import { api, download } from "@/server/api";
import { today } from "@/server/zone";
const from = (ws: Parameters<typeof setupOf>[0] & { name: string; userName: string }) => ({ agency: ws.name, phone: setupOf(ws).phone, person: ws.userName });
export const GET = api(({ ws, params }) => ({ text: letterOf(getRenewal(ws, params.id), from(ws)) }));
/** The letter as a person changed it. */
export const POST = api(async ({ ws, params, body }) => { const r = getRenewal(ws, params.id), { text } = await body(Letter); ws.record("letter.made", `${r.p.client}, ${r.p.number}`); return download(await letterPdf(text, from(ws), today(ws)), `Letter to ${r.p.client}.pdf`, "application/pdf"); }, { always: true });

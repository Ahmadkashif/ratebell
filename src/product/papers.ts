// The letter to a client as a PDF, and the work list as a spreadsheet.
import { PDFDocument, type PDFFont, rgb, StandardFonts } from "pdf-lib";
import { LINES, rangeWords } from "../engine/forecast.ts";
import { type Cell, writeXlsx } from "../engine/table.ts";
import { results } from "./desk.ts";
import { ADVICE, BOXES, CHOICES, OUTCOMES, type Renewal } from "./types.ts";
import { calm, longDay } from "./words.ts";

function plain(font: PDFFont, text: string): string {
  return [...text.normalize("NFC").replace(/[^\S\n]+/g, " ")].map((c) => { for (const t of [c, c.normalize("NFD").replace(/\p{M}/gu, "")]) { try { font.encodeText(t); if (t) return t; } catch { /* next */ } } return "?"; }).join("");
}
export async function letterPdf(text: string, from: { agency: string; phone: string }, day: string): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.TimesRoman), bold = await pdf.embedFont(StandardFonts.HelveticaBold), W = 612, H = 792, M = 72, ink = rgb(0.09, 0.13, 0.2), size = 11.5;
  pdf.setTitle(`Letter from ${from.agency}`); pdf.setCreator("Ratebell"); pdf.setProducer("Ratebell"); pdf.setLanguage("en-US");
  let page = pdf.addPage([W, H]), y = H - M;
  page.drawText(plain(bold, from.agency).slice(0, 70), { x: M, y, size: 15, font: bold, color: ink }); y -= 17; if (from.phone) { page.drawText(plain(font, from.phone), { x: M, y, size: 10.5, font, color: ink }); y -= 15; }
  y -= 14; page.drawText(longDay(day), { x: M, y, size, font, color: ink }); y -= 30;
  const put = (l: string) => { if (y < M) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(l, { x: M, y, size, font, color: ink }); y -= 16; };
  for (const part of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    for (const row of part.split("\n")) { let out = ""; for (let w of plain(font, row).trim().split(" ")) { while (font.widthOfTextAtSize(w, size) > W - 2 * M) { let n = w.length; while (font.widthOfTextAtSize(w.slice(0, n), size) > W - 2 * M) n--; if (out) put(out); put(w.slice(0, n)); w = w.slice(n); out = ""; } const next = out ? `${out} ${w}` : w; if (font.widthOfTextAtSize(next, size) > W - 2 * M) { put(out); out = w; } else out = next; } if (out) put(out); }
    y -= 9;
  }
  return new Uint8Array(await pdf.save()) as Uint8Array<ArrayBuffer>;
}
const LINE = (r: Renewal) => LINES[r.p.line as keyof typeof LINES];
const filedWords = (r: Renewal) => (r.f.advice === "unknown" ? "Not known" : r.waiting.length ? `${r.own.length ? `${rangeWords(r.f.range)}, and ` : ""}${r.waiting.length} not read yet` : r.own.length ? rangeWords(r.f.range) : "None listed");
export function workXlsx(rows: Renewal[], names: Map<string, string>) {
  const head: Cell[] = ["Renews", "Days left", "Client", "Contact", "Policy", "Carrier", "Line", "State", "Premium now", "Filed change", "At stake, low", "At stake, high", "Advice", "Why", "Carriers that filed less, or nothing", "Filing numbers", "Where it stands", "Who has it", "Note"];
  return writeXlsx([{ name: "Renewals", widths: [12, 9, 24, 26, 18, 24, 13, 7, 13, 16, 13, 13, 18, 44, 34, 28, 18, 18, 30], rows: [head, ...rows.map((r): Cell[] => [r.p.renews, r.days, r.p.client, r.p.contact, r.p.number, r.carrier, LINE(r), r.p.state, r.p.premium, filedWords(r), r.f.dollars.low, r.f.dollars.high, ADVICE[r.f.advice], r.f.why, r.f.rivals.filter((x) => !x.unread && x.high < r.f.range.low).map((x) => `${x.name} ${x.listed ? rangeWords(x) : "none listed"}`).join("; "), [...r.own, ...r.waiting].map((f) => f.number).join("; "), r.p.choice ? CHOICES[r.p.choice] : BOXES[r.box], names.get(r.p.worker_id ?? "") ?? "", r.p.note])] }]);
}
export function resultsXlsx(rows: Renewal[]) {
  return writeXlsx([{ name: "Results", widths: [12, 24, 18, 24, 13, 13, 13, 14, 16, 20, 24, 26, 12], rows: [["Renewed", "Client", "Policy", "Carrier", "Line", "Premium before", "Premium after", "Real change, %", "Filed change", "Against the filing", "How it ended", "Moved to", "From the list"], ...results(rows).map(({ r, real, against }): Cell[] => [r.p.renews, r.p.client, r.p.number, r.carrier, LINE(r), r.p.premium, r.p.final_premium, real, filedWords(r), against === "in" ? "As filed" : against === "above" ? "Rose more" : against === "below" ? "Rose less" : "", OUTCOMES[r.p.outcome!], r.p.moved_to, r.p.by_list ? "Yes" : "No"])] }]);
}
export const filingsWords = (r: Renewal) => r.own.map((f) => `${calm(f.company)}, ${f.number}`).join("; ");

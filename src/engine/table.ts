import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export type Cell = string | number | null;

/** Reads CSV, tab or semicolon text. Quotes may hold commas and line breaks. */
export function readText(text: string): string[][] {
  const s = text.replace(/^\uFEFF/, "");
  const first = s.slice(0, 5000).replace(/"[^"]*"/g, "").split(/\r?\n/).slice(0, 25).join("\n");
  const count = (c: string) => first.split(c).length;
  const sep = [",", "\t", ";", "|"].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const endCell = () => { row.push(cell); cell = ""; };
  const endRow = () => { endCell(); if (row.some((c) => c.trim())) rows.push(row); row = []; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === sep) endCell();
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; endRow(); }
    else cell += c;
  }
  if (cell || row.length) endRow();
  return rows;
}

const MAX_UNPACKED = 200e6;
const unesc = (s: string) => s.replace(/&(lt|gt|quot|apos|amp|#x[0-9a-f]+|#\d+);/gi, (_, e: string) =>
  ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[e.toLowerCase()] ?? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : +e.slice(1)));
const texts = (xml: string) => [...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => unesc(m[1])).join("");
const column = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

/** Which cell styles show a percentage. Excel keeps 12.5% as 0.125, and only the style says so. */
function percentStyles(xml: string): Set<number> {
  const at = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1] ?? "", own = new Map([...xml.matchAll(/<(?:\w+:)?numFmt\b[^>]*>/g)].map((m) => [at(m[0], "numFmtId"), unesc(at(m[0], "formatCode"))]));
  // A percent sign in quotes or after a backslash is only text, and Excel does not multiply for it.
  const shows = (id: string) => (own.has(id) ? own.get(id)!.replace(/"[^"]*"|\\.|\[[^\]]*\]|[_*]./g, "").includes("%") : id === "9" || id === "10");
  const cells = /<(?:\w+:)?cellXfs\b[^>]*>([\s\S]*?)<\/(?:\w+:)?cellXfs>/.exec(xml)?.[1] ?? "";
  return new Set([...cells.matchAll(/<(?:\w+:)?xf\b[^>]*>/g)].flatMap((m, i) => (shows(at(m[0], "numFmtId")) ? [i] : [])));
}
/** Excel may write a number as 1.25E-2. */
const plainNumber = (raw: string, percent: boolean) => { const n = Number(raw); if (!raw.trim() || !Number.isFinite(n)) return raw; return percent ? `${Number((n * 100).toPrecision(12))}%` : /e/i.test(raw) ? String(n) : raw; };

/** Reads every sheet of an Excel file (.xlsx) as rows of text. A cell that shows 12.5% comes out as "12.5%". */
export function readXlsx(bytes: Uint8Array): { name: string; rows: string[][] }[] {
  let size = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, { filter: (f) => { if (!/\.(xml|rels)$/.test(f.name)) return false; size += f.originalSize; if (size > MAX_UNPACKED) throw new Error("too big"); return true; } });
  } catch (e) {
    throw new Error((e as Error).message === "too big" ? "That Excel file unpacks to more than we can read. Split it by date and load each part." : "We could not open that Excel file. Save it again as .xlsx or .csv and try once more.");
  }
  const open = (name: string) => (files[name] ? strFromU8(files[name]) : "");
  const shared = [...open("xl/sharedStrings.xml").matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => texts(m[1]));
  const percent = percentStyles(open("xl/styles.xml"));
  const rels = new Map([...open("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)].map((m) => [/\bId="([^"]+)"/.exec(m[0])?.[1], /\bTarget="([^"]+)"/.exec(m[0])?.[1]?.replace(/^\/?(xl\/)?/, "xl/")]));
  return [...open("xl/workbook.xml").matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)].map((m) => {
    const xml = open(rels.get(/\br:id="([^"]+)"/.exec(m[0])?.[1]) ?? "");
    const rows: string[][] = [];
    for (const r of xml.matchAll(/<(?:\w+:)?row\b[^>]*>([\s\S]*?)<\/(?:\w+:)?row>/g)) {
      const row: string[] = [];
      for (const c of r[1].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
        const type = /\bt="(\w+)"/.exec(c[1])?.[1];
        const raw = /<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/.exec(c[2] ?? "")?.[1] ?? "";
        const i = ref ? column(ref) : row.length;
        if (i > 500) continue;
        while (row.length < i) row.push("");
        row[i] = type === "s" ? shared[+raw] ?? "" : type === "inlineStr" ? texts(c[2] ?? "") : type === undefined || type === "n" ? plainNumber(unesc(raw), percent.has(Number(/\bs="(\d+)"/.exec(c[1])?.[1] ?? -1))) : unesc(raw);
      }
      if (row.some((x) => x.trim())) rows.push(row);
    }
    return { name: unesc(/\bname="([^"]*)"/.exec(m[0])?.[1] ?? "Sheet"), rows };
  });
}

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const letter = (i: number): string => (i >= 26 ? letter(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));

/** Writes a plain Excel file. Text stays text, so entry numbers keep their leading zeros and nothing runs as a formula. */
export function writeXlsx(sheets: { name: string; widths?: number[]; rows: Cell[][] }[]): Uint8Array<ArrayBuffer> {
  const sheet = ({ rows, widths }: (typeof sheets)[number]) =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${widths ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : ""}<sheetData>${rows
      .map((r, y) => `<row r="${y + 1}">${r.map((c, x) => { const at = `r="${letter(x)}${y + 1}" s="${y === 0 ? 1 : typeof c === "number" ? 2 : 3}"`; return c === null || c === "" ? "" : typeof c === "number" ? `<c ${at}><v>${c}</v></c>` : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(c)}</t></is></c>`; }).join("")}</row>`).join("")}</sheetData></worksheet>`;
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", pkg = "http://schemas.openxmlformats.org/package/2006";
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const files: Record<string, string> = {
    "[Content_Types].xml": `${head}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${head}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${head}<Relationships xmlns="${pkg}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${head}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf fontId="0"/><xf fontId="1" applyFont="1"/><xf fontId="0" numFmtId="4" applyNumberFormat="1"/><xf fontId="0" numFmtId="49" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>`,
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = sheet(s); });
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, x]) => [k, strToU8(x)])), { level: 6 }) as Uint8Array<ArrayBuffer>;
}

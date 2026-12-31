// Turns a state's PDF into words with their place on the page, for the reader in src/engine/filings.ts.
import type { Word } from "../engine/filings.ts";
import { Oops } from "../server/errors.ts";
const MAX_PAGES = 120;
export async function pdfWords(bytes: Uint8Array): Promise<Word[][]> {
  const { getDocument, VerbosityLevel } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: false, disableFontFace: true, verbosity: VerbosityLevel.ERRORS });
  try {
    const doc = await task.promise.catch((e: Error) => { throw new Oops(415, e.name === "PasswordException" ? "This PDF has a password. Save a copy without one and add that." : "This PDF can't be opened. It may be damaged."); });
    if (doc.numPages > MAX_PAGES) throw new Oops(413, `This PDF has ${doc.numPages} pages. The limit is ${MAX_PAGES}.`);
    const pages: Word[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      pages.push((await page.getTextContent()).items.flatMap((i) => ("str" in i && i.str.trim() ? [{ x: Number(i.transform[4]), y: Number(i.transform[5]), w: i.width, s: i.str }] : [])));
      page.cleanup();
    }
    return pages;
  } finally { await task.destroy(); }
}

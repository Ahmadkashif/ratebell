import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { dateIn, guessColumns, lineIn, moneyIn, readBook, stateOf } from "@/engine/book";
import { key, propose } from "@/engine/carriers";
import { change, type Filing, lineOf, readReport, type Word } from "@/engine/filings";
import { readRates } from "@/engine/ratesheet";
import { readXlsx } from "@/engine/table";
import { back, forecast, rangeOf, RULE, touching } from "@/engine/forecast";

const f = (o: Partial<Filing>): Filing => ({ company: "Example Mutual", also: [], number: "EXAM-100000001", line: "home", fresh: "2027-01-01", renew: "2027-02-01", pct: 12, note: "", ...o });
const row = (y: number, ...cells: [number, string][]): Word[] => cells.map(([x, s]) => ({ x, y, w: s.length * 4, s }));

describe("state lists", () => {
  it("reads Oklahoma's table and keeps an empty date empty", () => {
    const page = [...row(700, [3, "SERFF State Rate Change Report - Homeowners"]), ...row(690, [3, "01/01/2026 to 11/30/2026"]), ...row(680, [3, "Alpha Insurance Company"], [200, "ALPH-134000001"], [300, "01/05/2027"], [420, "02/05/2027"], [525, "19.200 %"]), ...row(670, [3, "Beta Insurance Company"], [200, "BETA-G134000002"], [420, "03/01/2027"], [525, "-5.500 %"]), ...row(660, [3, "Gamma Insurance Company"], [200, "GAMM-134000003"], [300, "04/01/2027"], [525, "0.000 %"])], r = readReport([page])!;
    expect([r.kind, r.from, r.to, r.odd]).toEqual(["serff", "2026-01-01", "2026-11-30", []]);
    expect(r.filings.map((x) => [x.company, x.line, x.fresh, x.renew, x.pct])).toEqual([["Alpha Insurance Company", "home", "2027-01-05", "2027-02-05", 19.2], ["Beta Insurance Company", "home", null, "2027-03-01", -5.5], ["Gamma Insurance Company", "home", "2027-04-01", null, 0]]);
  });
  it("reads Mississippi's bulletin, with companies filed together", () => {
    const page = [...row(740, [216, "Mississippi Insurance Department"]), ...row(728, [203, "Property/Casualty Rate Filing Bulletin"]), ...row(710, [285, "JULY 2026"]), ...row(650, [18, "LEAD COMPANY"], [480, "FILING NUMBER"]), ...row(637, [18, "ALPHA INSURANCE COMPANY"], [480, "ALPH-134000001"]), ...row(625, [18, "OTHER COMPANIES"]), ...row(615, [18, "Alpha General Insurance Company"]), ...row(600, [18, "The companies file to revise base rates for their Homeowners program, resulting in an overall rate"]), ...row(590, [18, "decrease of 13.3%."]), ...row(580, [18, "New Business Date: 10/15/2026"], [224, "Renew Business Date:"])], r = readReport([page])!;
    expect([r.kind, r.from, r.to]).toEqual(["mississippi", "2026-07-01", "2026-07-31"]);
    expect(r.filings).toMatchObject([{ company: "ALPHA INSURANCE COMPANY", also: ["Alpha General Insurance Company"], line: "home", fresh: "2026-10-15", renew: null, pct: -13.3 }]);
  });
  it("does not read some other PDF", () => expect(readReport([row(700, [3, "Annual report"])])).toBeNull());
  it.each([["resulting in an overall rate decrease of 13.3%.", -13.3], ["an overall rate decrease in the amount of -9.1%", -9.1], ["an overall rate increase of 1.8%.", 1.8], ["resulting in an overall decrease of -19.2%", -19.2], ["This will result in an overall rate neutral impact.", 0], ["files to introduce their new program", null], ["represented a +1.2% rate change and the collective impact of both revisions is -8.01%, the isolated rate impact of this filing is -9.1%.", -9.1], ["There is a neutral (0.0%) impact from these changes.", 0], ["These loss costs represent a 0.2% overall rate increase.", 0.2], ["representing a -14.9% statewide change from the present loss cost provisions.", -14.9], ["which will result in a 7.385% increase.", 7.385], ["resulting in an increase of 7.2%.", 7.2], ["files a -9.9% reduction for renewal business to its previous Personal Auto filing, which had an overall rate impact of +19.9%.", null], ["results in a rate level change of -7.4% for one company and 2% for the other", null]])("change in: %s", (t, n) => expect(change(t)).toBe(n));
  it.each([["their Homeowners program", "home"], ["Private Passenger Automobile program", "auto"], ["Commercial Auto program", "other"], ["Mobile Home rates", "mobile"], ["Personal Umbrella Program", "umbrella"], ["Dwelling Fire Contents Only", "dwelling"], ["Businessowners Program", "other"], ["Unit-Owners (HO-6) Program", "home"], ["their Mississippi Home program", "home"]])("line in: %s", (t, l) => expect(lineOf(t)).toBe(l));
});
describe("carriers", () => {
  const known = [["SAFECO INSURANCE COMPANY OF AMERICA", "LBPM"], ["American Economy Insurance Company", "LBPM"], ["State Farm Fire and Casualty Company", "SFMA"], ["State Automobile Mutual Insurance Company", "STAT"], ["Progressive Northern Insurance Company", "PRGS"]].map(([name, c]) => ({ name: name!, codes: [c!] }));
  it("is sure only of the same name", () => { expect(key("Safeco Ins. Co. of America")).toBe(key("SAFECO INSURANCE COMPANY OF AMERICA")); expect(propose("Safeco Ins Co of America", known)).toEqual([{ name: "SAFECO INSURANCE COMPANY OF AMERICA", sure: true, why: "same" }]); });
  it("proposes a brand and its group, and never calls it sure", () => { const p = propose("Safeco", known); expect(p.map((x) => [x.name, x.sure, x.why])).toEqual([["SAFECO INSURANCE COMPANY OF AMERICA", false, "words"], ["American Economy Insurance Company", false, "group"]]); expect(propose("State Auto", known)[0]!.name).toMatch(/^State Automobile/); expect(propose("Nowhere Mutual", known)).toEqual([]); });
});
describe("renewal list", () => {
  it("guesses the columns of common exports", () => expect(guessColumns(["Client Name", "Policy #", "Writing Company", "LOB", "St", "Expiration Date", "Total Premium", "CSR"])).toEqual({ client: 0, number: 1, carrier: 2, line: 3, state: 4, renews: 5, premium: 6, handler: 7 }));
  it("reads dates, money, states and lines", () => { expect(["2/3/27", "2027-02-03", "02/03/2027 00:00", "46421", "13/40/2027"].map(dateIn)).toEqual(["2027-02-03", "2027-02-03", "2027-02-03", "2027-02-03", null]); expect(["$1,234.50", "0", "x"].map(moneyIn)).toEqual([1234.5, null, null]); expect(["ok", "Mississippi", "zz"].map(stateOf)).toEqual(["OK", "MS", null]); expect(["HO3", "AUTOP", "Personal Auto", "DFIRE", "PUMBR", "Mobile Home", "BOP"].map(lineIn)).toEqual(["home", "auto", "auto", "dwelling", "umbrella", "mobile", "other"]); });
  it("keeps the good rows and says what is wrong with the rest", () => { const r = readBook([["Client", "Policy number", "Carrier", "Line", "Renewal date", "Premium"], ["Jordan S.", "H-1", "Safeco", "Home", "3/1/2027", "$2,400"], ["", "H-2", "Safeco", "Home", "3/1/2027", "$2,400"], ["Casey P.", "H-1", "Safeco", "Home", "3/1/2027", "$2,400"], ["Riley E.", "H-3", "Safeco", "Home", "soon", "$2,400"]], { client: 0, number: 1, carrier: 2, line: 3, renews: 4, premium: 5 }, "OK"); expect(r.good).toMatchObject([{ client: "Jordan S.", state: "OK", term: 12, premium: 2400 }]); expect(r.bad.map((b) => b.row)).toEqual([3, 4, 5]); });
});
describe("forecast", () => {
  it("goes back whole months", () => { expect(back("2027-03-31", 1)).toBe("2027-02-28"); expect(back("2027-02-01", 12)).toBe("2026-02-01"); expect(back("2027-08-31", 6)).toBe("2027-02-28"); });
  it("counts a change once: on the first renewal after it starts", () => { const l = [f({ renew: "2027-02-01" })]; expect(touching(l, "2027-02-01", 12)).toHaveLength(1); expect(touching(l, "2027-01-31", 12)).toHaveLength(0); expect(touching(l, "2028-01-31", 12)).toHaveLength(1); expect(touching(l, "2028-02-01", 12)).toHaveLength(0); expect(touching(l, "2027-08-01", 6)).toHaveLength(0); });
  it("gives a range when more than one filing may apply", () => { expect(rangeOf([f({ pct: 19.2 }), f({ pct: 19.7 })])).toEqual({ low: 19.2, high: 19.7 }); expect(rangeOf([f({ pct: 10 }), f({ pct: 10, renew: "2027-05-01" })])).toEqual({ low: 10, high: 21 }); expect(rangeOf([f({ pct: 0 }), f({ pct: 8 })])).toEqual({ low: 8, high: 8 }); expect(rangeOf([])).toEqual({ low: 0, high: 0 }); });
  const p = { renews: "2027-03-01", term: 12, premium: 2000 }, other = (pct: number | null) => [{ name: "Beta", filings: [f({ pct })] }];
  it("says shop, call, check, leave or unknown", () => {
    expect(forecast(p, [f({ pct: 20 })], other(2), "2026-12-31")).toMatchObject({ advice: "shop", dollars: { low: 400, high: 400 } });
    expect(forecast(p, [f({ pct: 20 })], other(18), "2026-12-31").advice).toBe("call"); expect(forecast(p, [f({ pct: 20 })], [], "2026-12-31").advice).toBe("call");
    expect(forecast(p, [f({ pct: 3 }), f({ pct: 20 })], other(2), "2026-12-31").advice).toBe("check"); expect(forecast(p, [f({ pct: RULE.rise - 0.1 })], other(0), "2026-12-31").advice).toBe("leave"); expect(forecast(p, [], other(0), "2026-12-31").advice).toBe("leave");
    expect(forecast(p, null, other(0), null)).toMatchObject({ advice: "unknown", why: "Say which company in the state's list this carrier is." }); expect(forecast(p, [], other(0), null, { hasList: false })).toMatchObject({ advice: "unknown", why: "No list for this line and state yet." });
  });
  const said = (own: Filing[], others: Parameters<typeof forecast>[2] = [], listTo: string | null = "2027-12-31", waiting: Filing[] = []) => forecast(p, own, others, listTo, { waiting });
  it("never calls a renewal safe while a filing for its carrier waits for a person", () => {
    for (const [w, why] of [[f({ pct: null }), "no figure"], [f({ line: "other" }), "which line"], [f({ renew: null }), "no renewal date"], [f({ fresh: "2028-01-01", renew: "2025-01-01" }), "look like a slip"]] as const) { const r = said([], [], "2027-12-31", [w]); expect(r.advice).toBe("check"); expect(r.why).toContain(why); }
    expect(said([f({ pct: 3 })], [], null, [f({ pct: null })]).why).toContain("What we could read comes to +3%"); expect(said([f({ pct: 20 })], [], null, [f({ pct: null }), f({ pct: null })]).why).toMatch(/^2 filings/);
    // One that starts after this renewal, or before the last one, can't touch it. Nor can a change of nothing.
    for (const w of [f({ pct: null, renew: "2027-03-02" }), f({ pct: null, fresh: "2026-02-01", renew: "2026-03-01" }), f({ line: "other", pct: 0 })]) expect(said([], [], "2027-12-31", [w]).advice).toBe("leave");
  });
  it("says filed less only of a carrier that filed, and never of one we could not read", () => {
    const own = [f({ pct: 20 })], b = (filings: Filing[], waiting: Filing[] = [], name = "Beta") => ({ name, filings, waiting });
    expect(said(own, [b([f({ pct: 2 })])]).why).toBe("Beta has filed at least 5 points less."); expect(said(own, [b([])])).toMatchObject({ advice: "shop", why: "Beta has no change listed, so a quote there may help." });
    expect(said(own, [b([f({ pct: 2 })]), b([], [], "Gamma")]).why).toBe("Beta has filed at least 5 points less, and Gamma has no change listed.");
    for (const w of [f({ pct: null }), f({ line: "other" }), f({ pct: null, fresh: null, renew: null })]) { const r = said(own, [b([], [w])]); expect(r.advice).toBe("call"); expect(r.why).toContain("A filing from Beta still needs a person"); expect(r.why).not.toContain("no change listed"); expect(r.rivals[0]!.unread).toBe(true); }
    expect(said(own, [b([f({ pct: 2 })], [f({ pct: null })])]).advice).toBe("call");
    // Only a renewal date is known: that rise counts against the other carrier too.
    expect(said(own, [b([f({ pct: 19, fresh: null })])]).advice).toBe("call");
  });
  it("says how far the list runs in the same sentence", () => {
    expect(said([], [], "2026-12-31").why).toBe("No rise is listed for this renewal, but the list ends on December 31, 2026, before this renewal."); expect(said([], [], "2027-03-01").why).toBe("No rise is listed for this renewal. The list runs to March 1, 2027.");
    expect(said([], [], null).why).toContain("don't say how far they run"); expect(said([f({ pct: 4 })], [], "2026-12-31").why).toContain("under your 10% mark, but the list ends"); expect(said([f({ pct: -4 })], [], "2026-12-31").why).toContain("a cut, but the list ends");
  });
});
describe("spreadsheets of rate changes", () => {
  const cols = { company: 0, line: 1, renew: 2, pct: 3 }, sheet = (...pcts: string[]) => [["Company", "Line", "Renewals", "Change"], ...pcts.map((x, i) => [`Carrier ${i}`, "Home", "2027-02-01", x])], got = (r: ReturnType<typeof readRates>) => r.filings.map((x) => x.pct);
  const book = (cells: string, xfs: string, formats = "") => zipSync(Object.fromEntries(Object.entries({
    "xl/workbook.xml": '<workbook><sheets><sheet name="Rates" sheetId="1" r:id="rId1"/></sheets></workbook>', "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/styles.xml": `<styleSheet><numFmts>${formats}</numFmts><cellStyleXfs count="2"><xf numFmtId="10"/><xf numFmtId="10"/></cellStyleXfs><cellXfs>${xfs}</cellXfs></styleSheet>`, "xl/worksheets/sheet1.xml": `<worksheet><sheetData><row r="1">${cells}</row></sheetData></worksheet>`,
  }).map(([k, v]) => [k, strToU8(v)])));
  it("reads an Excel cell that shows a percentage as the person sees it", () => {
    const xfs = '<xf numFmtId="0"/><xf numFmtId="9"/><xf numFmtId="10"><alignment/></xf><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="166"/>', formats = '<numFmt numFmtId="164" formatCode="+0.0%;[Red]\\-0.0%"/><numFmt numFmtId="165" formatCode="0.0&quot;%&quot;"/><numFmt numFmtId="166" formatCode="0.0\\%"/>';
    const cells = [[0, "0.125"], [1, "0.12"], [2, "0.125"], [3, "-0.031"], [4, "12.5"], [5, "12.5"], [2, "1.2500000000000001E-2"], [0, "2.5E-1"], [2, "0"], [2, "0.28999999999999998"]].map(([s, v], i) => `<c r="${"ABCDEFGHIJ"[i]}1" s="${s}"><v>${v}</v></c>`).join("");
    expect(readXlsx(book(`${cells}<c r="K1" s="2" t="str"><v>0.5</v></c>`, xfs, formats))[0]!.rows[0]).toEqual(["0.125", "12%", "12.5%", "-3.1%", "12.5", "12.5", "1.25%", "0.25", "0%", "29%", "0.5"]);
  });
  it("asks what 0.125 means when every bare change is between -1 and 1", () => {
    expect(readRates(sheet("0.125", "0", "-0.03"), cols)).toMatchObject({ ask: "0.125" }); expect(got(readRates(sheet("0.125", "0", "-0.03", "(.02)"), cols, "part"))).toEqual([12.5, 0, -3, -2]); expect(got(readRates(sheet("0.125", "0", "-0.03"), cols, "percent"))).toEqual([0.125, 0, -0.03]);
    for (const s of [sheet("0.5%", "0.2%"), sheet("0.5", "12"), sheet("0", "0")]) expect(readRates(s, cols).ask).toBeNull(); expect(got(readRates(sheet("0.5%", "0.2"), cols, "part"))).toEqual([0.5, 20]); expect(readRates(sheet("1", "0"), cols).ask).toBe("1");
  });
  it("keeps a row with one thing missing, so that somebody fills it in", () => {
    const r = readRates([["Company", "Line", "Renewals", "Change"], ["A", "Home", "2027-02-01", "12%"], ["B", "Home", "2027-02-01", "n/a"], ["C", "Auto", "", "9%"], ["D", "", "2027-02-01", "9%"], ["E", "Home", "", ""], ["F", "Boat", "2027-02-01", "9%"]], cols);
    expect(r.filings.map((x) => [x.company, x.line, x.renew, x.pct])).toEqual([["A", "home", "2027-02-01", 12], ["B", "home", "2027-02-01", null], ["C", "auto", null, 9], ["D", "other", "2027-02-01", 9]]); expect(r.bad.map((b) => b.row)).toEqual([6, 7]); expect(readRates(sheet("n/a", "x"), cols).filings).toEqual([]);
  });
});

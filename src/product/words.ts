export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const noon = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00Z`);
export const longDay = (d: string) => noon(d).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
export const shortDay = (d: string) => noon(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
export const dollars = (n: number) => `${n < 0 ? "\u2212" : ""}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
export const span = (a: number, b: number) => (Math.round(a) === Math.round(b) ? dollars(a) : `${dollars(a)} to ${dollars(b)}`);
/** The day it is for the agency. Both states we read lists from are on Central time, and a day either way changes little here. */
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
export const addDays = (d: string, n: number) => new Date(noon(d).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const daysFrom = (a: string, b: string) => Math.round((noon(b).getTime() - noon(a).getTime()) / 86_400_000);
const SMALL = new Set(["of", "the", "and"]), SHORT = new Set(["usaa", "csaa", "lm", "amco", "qbe", "ace", "aig", "us", "usa", "llc", "geico", "mga", "naic"]);
/** SAFECO INSURANCE COMPANY OF AMERICA is hard to read in a list. Short names such as USAA stay as they are. */
export function calm(s: string): string {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().split(" ").map((w, i) => (i > 0 && SMALL.has(w) ? w : SHORT.has(w.replace(/[^a-z]/g, "")) ? w.toUpperCase() : w.replace(/^([^a-z]*)([a-z])/, (_, a: string, b: string) => a + b.toUpperCase()))).join(" ");
}
/** Keeps a spreadsheet from running a cell as a formula. */
const cell = (c: string | number | null) => {
  const s = c === null ? "" : typeof c === "number" ? String(c) : c.replace(/^(?=[=+\-@\t\r])/, "'");
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const csv = (rows: (string | number | null)[][]) => `\ufeff${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;

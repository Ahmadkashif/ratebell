import { pdf, type Person, upload } from "./helpers";

const columns = { client: 0, number: 1, carrier: 2, line: 3, renews: 4, premium: 5 };
const listOf = async (p: Person) => (await p.ok("POST", "/api/lists/notice", { state: "OK", company: `SECRET-A ${Math.random()}`, line: "home", renew: "2099-01-01", pct: 12 })).report.id as string;
const filingOf = async (p: Person) => (await p.ok("GET", `/api/lists/${await listOf(p)}`)).filings[0].id as string;
const carrierOf = async (p: Person) => (await p.ok("POST", "/api/carriers", { name: `SECRET-A ${Math.random()}`, state: "OK", line: "home" })).carrier.id as string;
const renewalOf = async (p: Person) => { const number = `N${Math.random()}`; await p.ok("POST", "/api/book", { name: "a.csv", columns, rows: [["Client", "Policy", "Carrier", "Line", "Renews", "Premium"], ["SECRET-A", number, "Nine Elms", "Home", "2099-01-05", "900"]] }); return (await p.ok("GET", "/api/renewals")).renewals.find((r: { p: { number: string } }) => r.p.number === number).p.id as string; };
/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/lists/[id]": { make: async (p) => `/api/lists/${await listOf(p)}` },
  "/api/filings/[id]": { make: async (p) => `/api/filings/${await filingOf(p)}`, change: { line: "auto", pct: 1, renew: "2099-02-01" } },
  "/api/carriers/[id]": { make: async (p) => `/api/carriers/${await carrierOf(p)}`, change: { legal: [] } },
  "/api/renewals/[id]": { make: async (p) => `/api/renewals/${await renewalOf(p)}`, change: { choice: "shop", note: "stolen" } },
  "/api/renewals/[id]/end": { make: async (p) => `/api/renewals/${await renewalOf(p)}/end`, change: { outcome: "left" } },
  "/api/renewals/[id]/letter": { make: async (p) => `/api/renewals/${await renewalOf(p)}/letter`, change: { text: "A letter that is long enough to send." } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/samples/[name]", "/api/billing/webhook", "/api/contact"];

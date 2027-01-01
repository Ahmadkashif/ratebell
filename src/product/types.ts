import { z } from "zod";
import { STATES } from "../engine/book.ts";
import type { Filing, LineOf } from "../engine/filings.ts";
import type { Advice, Forecast } from "../engine/forecast.ts";

export type SetupRow = { id: string; state: string; rise: number; gap: number; ahead: number; per_week: number; phone: string };
export type ReportRow = { id: string; state: string; kind: "serff" | "mississippi" | "table" | "typed"; name: string; from_day: string | null; to_day: string | null; lines: string; file_id: string | null; skipped: number; odd: string; by_name: string; created_at: string };
export type FilingRow = {
  id: string; report_id: string; state: string; company: string; also: string; number: string; line: LineOf; fresh: string | null; renew: string | null; pct: number | null; note: string;
  /** Why a person should look at it, or empty. */ look: string;
  fixed: number; off: number; created_at: string;
};
export type CarrierRow = { id: string; name: string; key: string; legal: string; seen: string; checked_by: string | null; extra: string };
export type Choice = "shop" | "call" | "leave";
export type Outcome = "kept" | "moved" | "left";
export type PolicyRow = {
  id: string; carrier_id: string; client: string; number: string; line: LineOf; state: string; renews: string; premium: number; term: number; contact: string; handler: string;
  skip: string; choice: Choice | null; worker_id: string | null; outcome: Outcome | null; final_premium: number | null; moved_to: string; by_list: number; note: string; created_at: string;
  /** When somebody last said how it ended. It stays when the end is taken back. */ finished_at: string | null;
};
/** A filing with the id that a person can point at. */
export type Filed = Filing & { id: string; /** The list it came with. */ report: string; look: string };
/**
 * todo: act on it. working: somebody took it. ended: the date has passed and nobody said how it went.
 * later: too far ahead. quiet: nothing to do. done: it has an end.
 */
export type Box = "todo" | "working" | "ended" | "later" | "quiet" | "done";
export type Renewal = {
  p: PolicyRow; carrier: string; f: Forecast;
  /** Filings that touch this renewal, and those a person said are not about it. */ own: Filed[]; skipped: Filed[];
  /** Filings that may touch it, but that a person has to read first. */ waiting: Filed[];
  /** Days from today to the renewal. */ days: number; box: Box;
  /** One of this week's, up to what the agency says it can do. */ week: boolean;
  /** The last day the lists for this state and line go up to. */ covered: string | null;
  /** For a renewal that was closed: the lists it was judged on. */ lists: string[];
};
export const BOXES: Record<Box, string> = { todo: "To act on", working: "Being worked on", ended: "How did it end?", later: "Further ahead", quiet: "Nothing to do", done: "Finished" };
export const ADVICE: Record<Advice, string> = { shop: "Re-shop", call: "Call first", check: "Check the filing", leave: "Leave it", unknown: "Can't tell yet" };
export const CHOICES: Record<Choice, string> = { shop: "Re-shop it", call: "Call the client", leave: "Leave it" };
export const OUTCOMES: Record<Outcome, string> = { kept: "Stayed with the carrier", moved: "Moved to another of our carriers", left: "Left the agency" };

const text = (max: number) => z.string().trim().max(max);
const state = z.string().refine((s) => s in STATES, "Choose a state.");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Give a date.").refine((d) => !Number.isNaN(Date.parse(d)), "Give a date.");
const line = z.enum(["home", "auto", "dwelling", "mobile", "umbrella"], "Choose a line.");
const whole = (min: number, max: number, what: string) => z.coerce.number(what).int(what).min(min, what).max(max, what);
const RISE = "Give a rise from 1 to 100 percent.", GAP = "Give a gap from 0 to 100 points.", CHANGE = "Give a change from -90 to 200 percent.", PREMIUM = "Give the new premium as a number.";
const change = z.coerce.number(CHANGE).min(-90, CHANGE).max(200, CHANGE);
export const ChangeSetup = z.object({
  state, rise: z.coerce.number(RISE).min(1, RISE).max(100, RISE), gap: z.coerce.number(GAP).min(0, GAP).max(100, GAP),
  ahead: whole(14, 365, "Give 14 to 365 days."), per_week: whole(1, 1000, "Give a number from 1 to 1,000."), phone: text(40).default(""),
});
export type ChangeSetup = z.output<typeof ChangeSetup>;
const column = z.number().int().min(0).max(500).optional();
const rows = (max: number) => z.array(z.array(z.string().max(2000)).max(500)).min(2, "That list is empty.").max(max);
export const RateSheet = z.object({ name: text(200), state, rows: rows(20_000), columns: z.object({ company: column, line: column, renew: column, pct: column, fresh: column, number: column }), /** What a bare 0.125 means: 0.125% or 12.5%. */ scale: z.enum(["percent", "part"]).optional() });
export type RateSheet = z.output<typeof RateSheet>;
export const Notice = z.object({ state, company: text(160).min(2, "Give the company's name."), line, renew: day, pct: change, number: text(40).default(""), note: text(400).default("") });
export type Notice = z.output<typeof Notice>;
export const FixFiling = z.union([z.object({ off: z.boolean() }), z.object({ line, pct: change, renew: day, fresh: z.union([day, z.literal("")]).default("") })]);
export type FixFiling = z.output<typeof FixFiling>;
export const Book = z.object({
  name: text(200), rows: rows(30_000),
  columns: z.object({ client: column, number: column, carrier: column, line: column, state: column, renews: column, premium: column, term: column, contact: column, handler: column }),
});
export type Book = z.output<typeof Book>;
export const LinkCarrier = z.object({ legal: z.array(text(200).min(1)).max(80), extra: z.array(z.string().regex(/^[A-Z]{2}\/(?:home|auto|dwelling|mobile|umbrella)$/)).max(260).optional() });
export type LinkCarrier = z.output<typeof LinkCarrier>;
export const NewCarrier = z.object({ name: text(120).min(2, "Give the carrier's name."), state, line });
export type NewCarrier = z.output<typeof NewCarrier>;
export const Work = z.object({ choice: z.enum(["shop", "call", "leave"]).nullable().optional(), worker: z.string().max(100).nullable().optional(), note: text(1000).optional(), skip: z.object({ filing: z.string().max(64), on: z.boolean() }).optional() });
export type Work = z.output<typeof Work>;
export const End = z.object({ outcome: z.enum(["kept", "moved", "left"], "Choose how it ended.").nullable(), premium: z.union([z.literal(""), z.coerce.number(PREMIUM).positive(PREMIUM).max(1e6, PREMIUM)]).default(""), to: text(120).default("") });
export type End = z.output<typeof End>;
export const Letter = z.object({ text: text(6000).min(20, "The letter is empty.") });

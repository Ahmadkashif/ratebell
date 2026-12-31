import { board, members } from "@/product/desk";
import { workXlsx } from "@/product/papers";
import { BOXES, type Box } from "@/product/types";
import { api, download } from "@/server/api";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** ?box=todo keeps one group, ?week=1 keeps this week's, ?as=xlsx makes a spreadsheet for a rater or a call list. */
export const GET = api(({ ws, req }) => {
  const q = new URL(req.url).searchParams, box = q.get("box"), rows = board(ws).filter((r) => (!box || !(box in BOXES) || r.box === (box as Box)) && (!q.get("week") || r.week));
  return q.get("as") === "xlsx" ? download(workXlsx(rows, new Map(members(ws).map((m) => [m.id, m.name]))), "Renewals.xlsx", XLSX) : { renewals: rows };
});

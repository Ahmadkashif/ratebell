import { filingsIn, getReport, removeReport } from "@/product/desk";
import { api } from "@/server/api";
export const GET = api(({ ws, params }) => ({ list: getReport(ws, params.id), filings: filingsIn(ws, params.id) }));
export const DELETE = api(({ ws, params }) => removeReport(ws, params.id));

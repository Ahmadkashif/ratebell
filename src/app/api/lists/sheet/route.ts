import { addRateSheet } from "@/product/desk";
import { RateSheet } from "@/product/types";
import { api } from "@/server/api";
export const POST = api(async ({ ws, body }) => addRateSheet(ws, await body(RateSheet)));

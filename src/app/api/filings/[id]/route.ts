import { fixFiling } from "@/product/desk";
import { FixFiling } from "@/product/types";
import { api } from "@/server/api";
export const PATCH = api(async ({ ws, params, body }) => ({ filing: fixFiling(ws, params.id, await body(FixFiling)) }));

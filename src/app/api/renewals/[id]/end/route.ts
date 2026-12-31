import { end } from "@/product/desk";
import { End } from "@/product/types";
import { api } from "@/server/api";
export const PUT = api(async ({ ws, params, body }) => ({ policy: end(ws, params.id, await body(End)) }));

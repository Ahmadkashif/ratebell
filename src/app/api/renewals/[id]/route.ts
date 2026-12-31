import { getRenewal, removePolicy, work } from "@/product/desk";
import { Work } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws, params }) => ({ renewal: getRenewal(ws, params.id) }));
export const PATCH = api(async ({ ws, params, body }) => ({ policy: work(ws, params.id, await body(Work)) }));
export const DELETE = api(({ ws, params }) => removePolicy(ws, params.id));

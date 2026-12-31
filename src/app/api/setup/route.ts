import { changeSetup, setupOf } from "@/product/desk";
import { ChangeSetup } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ setup: setupOf(ws) }));
export const PUT = api(async ({ ws, body }) => ({ setup: changeSetup(ws, await body(ChangeSetup)) }), { owner: true });

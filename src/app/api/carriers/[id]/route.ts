import { linkCarrier, removeCarrier } from "@/product/desk";
import { LinkCarrier } from "@/product/types";
import { api } from "@/server/api";
export const PUT = api(async ({ ws, params, body }) => ({ carrier: linkCarrier(ws, params.id, await body(LinkCarrier)) }));
export const DELETE = api(({ ws, params }) => removeCarrier(ws, params.id));

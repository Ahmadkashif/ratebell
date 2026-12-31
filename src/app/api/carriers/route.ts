import { addCarrier, linked } from "@/product/desk";
import { NewCarrier } from "@/product/types";
import { api } from "@/server/api";
export const GET = api(({ ws }) => ({ carriers: linked(ws) }));
export const POST = api(async ({ ws, body }) => ({ carrier: addCarrier(ws, await body(NewCarrier)) }));

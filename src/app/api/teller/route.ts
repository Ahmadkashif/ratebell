import { z } from "zod";
import { setTeller } from "@/product/desk";
import { api } from "@/server/api";
/** Each person switches their own messages on or off. */
export const PUT = api(async ({ ws, body }) => setTeller(ws, (await body(z.object({ on: z.boolean() }))).on));

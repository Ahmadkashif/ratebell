import { addStatePdf, reports } from "@/product/desk";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
export const GET = api(({ ws }) => ({ lists: reports(ws) }));
export const POST = api(async ({ ws, req }) => {
  const given = (await form(req)).get("file"); if (!(given instanceof File)) throw new Oops(400, "Choose a file first.");
  return addStatePdf(ws, given);
});

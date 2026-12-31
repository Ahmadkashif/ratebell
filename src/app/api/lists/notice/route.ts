import { addNotice } from "@/product/desk";
import { Notice } from "@/product/types";
import { api } from "@/server/api";
export const POST = api(async ({ ws, body }) => addNotice(ws, await body(Notice)));

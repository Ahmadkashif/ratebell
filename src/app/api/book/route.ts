import { addBook } from "@/product/desk";
import { Book } from "@/product/types";
import { api } from "@/server/api";
export const POST = api(async ({ ws, body }) => addBook(ws, await body(Book)));

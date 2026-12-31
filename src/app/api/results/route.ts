import { board } from "@/product/desk";
import { resultsXlsx } from "@/product/papers";
import { api, download } from "@/server/api";
export const GET = api(({ ws }) => download(resultsXlsx(board(ws)), "Results.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));

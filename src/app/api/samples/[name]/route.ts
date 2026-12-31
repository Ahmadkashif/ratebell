import { sampleFile } from "@/product/seed";
import { answer, download } from "@/server/api";
import { notFound } from "@/server/errors";
/** Two made-up files to try the uploads with. Dates are worked out from today, so they never go stale. */
export const GET = (req: Request, ctx: { params: Promise<{ name: string }> }) => answer(req, async () => { const { name } = await ctx.params, text = sampleFile(name); if (!text) throw notFound("That file"); return download(text, name, "text/csv"); });

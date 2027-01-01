import { db } from "../server/db.ts";
import { today } from "../server/zone.ts";
import { addDays } from "./words.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  // Renewals whose date is long past stay as history and don't count.
  renewals: (id) => (db().prepare("select count(*) n from policy where workspace_id = ? and renews >= ?").get(id, addDays(today({ id }), -31)) as { n: number }).n,
};

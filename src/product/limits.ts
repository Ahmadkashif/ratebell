import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  // Renewals whose date is long past stay as history and don't count.
  renewals: (id) => (db().prepare("select count(*) n from policy where workspace_id = ? and renews >= date('now', '-31 days')").get(id) as { n: number }).n,
};

/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Ratebell",
  /** Short, lower case. Used for cookies and file names. */
  slug: "ratebell",
  port: 5233,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 10, storageMb: 500, renewals: 5000 } } as Plan,
  plans: [
    { id: "desk", name: "Desk", monthly: 79, currency: "USD", stripePriceEnv: "STRIPE_PRICE_DESK", limits: { members: 3, storageMb: 1000, renewals: 1500 } },
    { id: "office", name: "Office", monthly: 149, currency: "USD", stripePriceEnv: "STRIPE_PRICE_OFFICE", limits: { members: 10, storageMb: 5000, renewals: 6000 } },
    { id: "region", name: "Region", monthly: 299, currency: "USD", stripePriceEnv: "STRIPE_PRICE_REGION", limits: { members: 40, storageMb: 20000, renewals: 25000 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "text/csv", "text/plain",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};

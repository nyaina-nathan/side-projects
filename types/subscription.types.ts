import type { SubscriptionState } from "@/prisma/generated/client";

export type SubscriptionSummary = {
  state: SubscriptionState | null;
  is_active: boolean;
  cancels_at_period_end: boolean;
  next_billing_date: string | null;
};

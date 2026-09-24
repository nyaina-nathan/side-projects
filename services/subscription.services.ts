import { prisma } from "@/lib/prisma";
import type { SubscriptionSummary } from "@/types/subscription.types";

const INACTIVE_SUMMARY: SubscriptionSummary = {
  state: null,
  is_active: false,
  cancels_at_period_end: false,
  next_billing_date: null,
};

export async function getSubscriptionSummary(
  userId: string,
): Promise<SubscriptionSummary> {
  const subscription = await prisma.user_subscriptions.findUnique({
    where: { user_id: userId },
  });

  if (!subscription) {
    return INACTIVE_SUMMARY;
  }

  const { state, current_period_end } = subscription;

  return {
    state,
    // A pending cancellation still grants access through the paid period.
    is_active: state === "active" || state === "to_be_cancelled",
    cancels_at_period_end: state === "to_be_cancelled",
    next_billing_date: current_period_end?.toISOString() ?? null,
  };
}

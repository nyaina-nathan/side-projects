import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { notFound } from "@/lib/errors";
import { withErrorHandling } from "@/lib/handler";
import { getPaddleInstance } from "@/lib/paddle";
import { prisma } from "@/lib/prisma";
import { SubscriptionState } from "@/prisma/generated/client";

export const runtime = "nodejs";

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);

  // Ownership is implicit: derive the subscription from the authenticated user
  // rather than trusting a client-supplied subscription id.
  const subscription = await prisma.user_subscriptions.findUnique({
    where: { user_id: userId },
  });

  if (!subscription) {
    throw notFound("No subscription found", "paddle");
  }

  // Schedule cancellation for the end of the current billing period. Paddle
  // keeps the subscription `active` and records a scheduled change, so the
  // user retains access through what they have already paid for.
  const paddle = getPaddleInstance();
  await paddle.subscriptions.cancel(subscription.paddle_subscription_id, {
    effectiveFrom: "next_billing_period",
  });

  await prisma.user_subscriptions.update({
    where: { user_id: userId },
    data: {
      // `status` stays "active" (Paddle's value); the derived `state` marks
      // the pending cancellation.
      state: SubscriptionState.to_be_cancelled,
      cancel_at_period_end: true,
      last_paddle_sync: new Date(),
      updated_at: new Date(),
      // current_period_end is intentionally left untouched.
    },
  });

  return NextResponse.json({ state: SubscriptionState.to_be_cancelled });
});

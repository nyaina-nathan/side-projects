import {
  type EventEntity,
  EventName,
  type SubscriptionActivatedEvent,
  type SubscriptionCanceledEvent,
  type SubscriptionCreatedEvent,
  type SubscriptionPastDueEvent,
  type SubscriptionPausedEvent,
  type SubscriptionResumedEvent,
  type SubscriptionTrialingEvent,
  type SubscriptionUpdatedEvent,
  type TransactionCompletedEvent,
} from "@paddle/paddle-node-sdk";
import { Prisma } from "@/prisma/generated/client";
import { prisma } from "@/lib/prisma";

type SubscriptionEvent =
  | SubscriptionActivatedEvent
  | SubscriptionCanceledEvent
  | SubscriptionCreatedEvent
  | SubscriptionPastDueEvent
  | SubscriptionPausedEvent
  | SubscriptionResumedEvent
  | SubscriptionTrialingEvent
  | SubscriptionUpdatedEvent;

/**
 * Paddle delivers at-least-once: the same `event.eventId` arrives on every
 * retry. Every handler below is idempotent (upsert keyed on a Paddle id).
 */
export async function processPaddleEvent(event: EventEntity): Promise<void> {
  switch (event.eventType) {
    case EventName.TransactionCompleted:
      return recordTransactionCompleted(event);
    case EventName.SubscriptionActivated:
    case EventName.SubscriptionCanceled:
    case EventName.SubscriptionCreated:
    case EventName.SubscriptionPastDue:
    case EventName.SubscriptionPaused:
    case EventName.SubscriptionResumed:
    case EventName.SubscriptionTrialing:
    case EventName.SubscriptionUpdated:
      return syncSubscription(event);
    default:
      // Events we don't handle yet are acknowledged without side effects.
      return;
  }
}

async function recordTransactionCompleted(
  event: TransactionCompletedEvent,
): Promise<void> {
  const userId = readUserId(event.data.customData);

  if (!userId) {
    // Without a local user id we cannot satisfy the required FK. Acknowledge
    // (2xx) rather than throw, so Paddle does not retry forever.
    console.warn(
      `Paddle webhook: ${event.eventType} ${event.eventId} has no customData.user_id; skipping`,
    );
    return;
  }

  await prisma.payment_events.upsert({
    where: { paddle_event_id: event.eventId },
    update: {},
    create: {
      user_id: userId,
      paddle_event_id: event.eventId,
      event_type: event.eventType,
      paddle_response: toJson(event.data),
    },
  });
}

async function syncSubscription(event: SubscriptionEvent): Promise<void> {
  const data = event.data;
  const userId = readUserId(data.customData);

  const now = new Date();
  const currentPeriodStart = data.currentBillingPeriod?.startsAt
    ? new Date(data.currentBillingPeriod.startsAt)
    : null;
  const currentPeriodEnd = data.currentBillingPeriod?.endsAt
    ? new Date(data.currentBillingPeriod.endsAt)
    : null;
  // A pending cancel keeps status "active" until the period ends; the
  // scheduled change is what signals "will not renew".
  const cancelAtPeriodEnd = data.scheduledChange?.action === "cancel";

  const state = {
    status: data.status,
    current_period_start: currentPeriodStart,
    current_period_end: currentPeriodEnd,
    cancel_at_period_end: cancelAtPeriodEnd,
    last_paddle_sync: now,
    updated_at: now,
  };

  if (!userId) {
    // No custom data: refresh an existing row if we already know this
    // subscription, otherwise acknowledge without creating anything.
    await prisma.user_subscriptions.updateMany({
      where: { paddle_subscription_id: data.id },
      data: state,
    });
    return;
  }

  // One subscription per user (`user_id` is unique), so key the upsert on
  // `user_id`. This also handles a resubscribe replacing the old sub id.
  await prisma.user_subscriptions.upsert({
    where: { user_id: userId },
    update: {
      paddle_subscription_id: data.id,
      ...state,
    },
    create: {
      user_id: userId,
      paddle_subscription_id: data.id,
      ...state,
    },
  });
}

function readUserId(
  customData: Record<string, unknown> | null | undefined,
): string | null {
  const value = customData?.user_id;
  return typeof value === "string" && value.length > 0 ? value : null;
}

function toJson(value: unknown): Prisma.InputJsonValue {
  // SDK entities are class instances; round-trip to a plain JSON value that
  // Prisma can persist in a Json column.
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

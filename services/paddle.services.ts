import {
  type EventEntity,
  EventName,
  type SubscriptionActivatedEvent,
  type SubscriptionCanceledEvent,
  type SubscriptionCreatedEvent,
  type SubscriptionNotification,
  type SubscriptionPastDueEvent,
  type SubscriptionPausedEvent,
  type SubscriptionResumedEvent,
  type SubscriptionTrialingEvent,
  type SubscriptionUpdatedEvent,
} from "@paddle/paddle-node-sdk";
import { prisma } from "@/lib/prisma";
import { SubscriptionState } from "@/prisma/generated/client";

type SubscriptionCreateEvent =
  | SubscriptionCreatedEvent
  | SubscriptionActivatedEvent;

type SubscriptionStatusEvent =
  | SubscriptionPausedEvent
  | SubscriptionCanceledEvent;

type SubscriptionUpdateEvent =
  | SubscriptionUpdatedEvent
  | SubscriptionTrialingEvent
  | SubscriptionPastDueEvent
  | SubscriptionResumedEvent;

/**
 * Paddle delivers at-least-once: the same `event.eventId` arrives on every
 * retry. Every handler below is idempotent.
 */
export async function processPaddleEvent(event: EventEntity): Promise<void> {
  switch (event.eventType) {
    case EventName.SubscriptionCreated:
    case EventName.SubscriptionActivated:
      return activateSubscription(event);
    case EventName.SubscriptionPaused:
    case EventName.SubscriptionCanceled:
      return setSubscriptionStatus(event);
    case EventName.SubscriptionUpdated:
    case EventName.SubscriptionTrialing:
    case EventName.SubscriptionPastDue:
    case EventName.SubscriptionResumed:
      return updateSubscription(event);
    default:
      // Events we don't handle yet are acknowledged without side effects.
      return;
  }
}

/**
 * A newly created/activated subscription gets a fresh row. Keyed on `user_id`
 * (unique) so retries and re-subscribes are idempotent.
 */
async function activateSubscription(
  event: SubscriptionCreateEvent,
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

  const state = subscriptionState(event.data);

  await prisma.user_subscriptions.upsert({
    where: { user_id: userId },
    update: {
      paddle_subscription_id: event.data.id,
      ...state,
    },
    create: {
      user_id: userId,
      paddle_subscription_id: event.data.id,
      ...state,
    },
  });
}

/**
 * Pausing or canceling flips the stored status. The subscription row should
 * already exist from its create/activate event.
 */
async function setSubscriptionStatus(
  event: SubscriptionStatusEvent,
): Promise<void> {
  const status =
    event.eventType === EventName.SubscriptionCanceled
      ? SubscriptionState.canceled
      : SubscriptionState.paused;

  const result = await prisma.user_subscriptions.updateMany({
    where: { paddle_subscription_id: event.data.id },
    data: {
      status,
      state: status,
      cancel_at_period_end: status === SubscriptionState.canceled,
      last_paddle_sync: new Date(),
      updated_at: new Date(),
    },
  });

  if (result.count === 0) {
    console.warn(
      `Paddle webhook: ${event.eventType} ${event.eventId} matched no subscription row (${event.data.id})`,
    );
  }
}

/**
 * The billing cycle changed (new period / next payment) or the status moved
 * (trialing, past_due, resumed). Refresh the row to the latest state.
 */
async function updateSubscription(
  event: SubscriptionUpdateEvent,
): Promise<void> {
  const state = subscriptionState(event.data);
  const userId = readUserId(event.data.customData);

  if (userId) {
    // Upsert so an `updated` that arrives before `created` still lands.
    await prisma.user_subscriptions.upsert({
      where: { user_id: userId },
      update: {
        paddle_subscription_id: event.data.id,
        ...state,
      },
      create: {
        user_id: userId,
        paddle_subscription_id: event.data.id,
        ...state,
      },
    });
    return;
  }

  await prisma.user_subscriptions.updateMany({
    where: { paddle_subscription_id: event.data.id },
    data: state,
  });
}

function subscriptionState(data: SubscriptionNotification) {
  // Raw Paddle lifecycle status, kept in sync with the vendor.
  const status = data.status as SubscriptionState;
  // Derived app state: a pending cancel reads as `to_be_cancelled` even
  // though Paddle still reports the subscription as `active`.
  const state =
    status === SubscriptionState.active &&
    data.scheduledChange?.action === "cancel"
      ? SubscriptionState.to_be_cancelled
      : status;

  return {
    status,
    state,
    current_period_start: toDate(data.currentBillingPeriod?.startsAt),
    current_period_end: toDate(data.currentBillingPeriod?.endsAt),
    // A pending cancel keeps status "active" until the period ends; the
    // scheduled change is what signals "will not renew".
    cancel_at_period_end: data.scheduledChange?.action === "cancel",
    last_paddle_sync: new Date(),
    updated_at: new Date(),
  };
}

function readUserId(
  customData: Record<string, unknown> | null | undefined,
): string | null {
  const value = customData?.user_id;
  return typeof value === "string" && value.length > 0 ? value : null;
}

function toDate(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

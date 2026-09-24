"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { initializePaddle, type Paddle } from "@paddle/paddle-js";

type ManageSubscriptionButtonProps = {
  userId: string;
  userEmail: string;
};

export function ManageSubscriptionButton({
  userId,
  userEmail,
}: ManageSubscriptionButtonProps) {
  const router = useRouter();
  const [paddle, setPaddle] = useState<Paddle | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCheckout = useCallback(async () => {
    setPending(true);
    setError(null);

    try {
      const paddleToken = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
      const priceId = process.env.NEXT_PUBLIC_PADDLE_PRICE_ID;

      if (!paddleToken || !priceId) {
        throw new Error("Missing Paddle environment variables");
      }

      // Reuse the initialized instance across clicks where possible.
      const instance =
        paddle ??
        (await initializePaddle({
          environment: "sandbox",
          token: paddleToken,
          eventCallback: (event) => {
            if (event.name === "checkout.completed") {
              // The webhook provisions the subscription; refresh so the
              // server section reflects it.
              router.refresh();
            }
          },
        }));

      if (!instance) {
        throw new Error("Unable to initialize Paddle checkout");
      }

      setPaddle(instance);

      instance.Checkout.open({
        items: [{ priceId, quantity: 1 }],
        // Flows through to the webhook as `event.data.customData`, letting us
        // attribute the subscription to a local user.
        customData: {
          user_id: userId,
          user_email: userEmail,
        },
        customer: {
          email: userEmail,
        },
        settings: {
          displayMode: "overlay",
          variant: "one-page",
          successUrl: "http://localhost:3000/settings",
        },
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to open checkout. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }, [paddle, router, userEmail, userId]);

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={openCheckout}
        disabled={pending}
        className="border border-neutral-900 bg-neutral-900 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Opening…" : "Manage subscription"}
      </button>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { CancelSubscriptionDialog } from "@/components/settings/CancelSubscriptionDialog";
import { SubscriptionCancelToast } from "@/components/settings/SubscriptionCancelToast";
import { cancelSubscription } from "@/lib/subscription-client";

export function SubscriptionControls() {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const dismissToast = useCallback(() => setToastVisible(false), []);

  function openDialog() {
    setError(null);
    setDialogOpen(true);
  }

  async function handleConfirmed() {
    setPending(true);
    setError(null);

    const result = await cancelSubscription();

    setPending(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    setDialogOpen(false);
    setToastVisible(true);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <button
        type="button"
        onClick={openDialog}
        disabled={pending}
        className="border border-red-300 bg-red-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
      >
        Cancel my subscription
      </button>

      {dialogOpen ? (
        <CancelSubscriptionDialog
          pending={pending}
          error={error}
          onOpenChange={(open) => {
            if (!open) {
              setDialogOpen(false);
            }
          }}
          onConfirmed={handleConfirmed}
        />
      ) : null}

      {toastVisible ? (
        <SubscriptionCancelToast onDismiss={dismissToast} />
      ) : null}
    </div>
  );
}

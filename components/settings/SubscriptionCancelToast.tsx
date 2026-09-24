"use client";

import { useEffect } from "react";

const TOAST_DURATION_MS = 20_000;

export function SubscriptionCancelToast({
  onDismiss,
}: {
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, TOAST_DURATION_MS);

    return () => clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 border border-neutral-900 bg-white px-4 py-3 text-sm leading-relaxed text-neutral-700 shadow-[8px_8px_0_0_var(--color-neutral-900)]"
    >
      You still have valid access until the end of your billing cycle but you
      will not be charged anymore after it.
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { WizardButton } from "@/components/projects/WizardButton";

export function CancelSubscriptionDialog({
  pending,
  error,
  onOpenChange,
  onConfirmed,
}: {
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirmed: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  function close() {
    const dialog = dialogRef.current;

    if (dialog?.open) {
      dialog.close();
    } else {
      onOpenChange(false);
    }
  }

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();

    if (!pending) {
      close();
    }
  }

  function handleDialogClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget || pending) {
      return;
    }

    close();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => onOpenChange(false)}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="cancel-subscription-title"
      className="m-auto w-[calc(100vw-2rem)] max-w-md border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/40"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {"// cancel subscription"}
            </span>
            <h2
              id="cancel-subscription-title"
              className="font-display text-2xl leading-none text-neutral-900"
            >
              Cancel subscription
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={pending}
            aria-label="Close"
            className="flex size-8 shrink-0 items-center justify-center border border-neutral-300 text-neutral-500 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            ✕
          </button>
        </header>

        {error ? (
          <div
            role="alert"
            className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        <p className="text-sm leading-relaxed text-neutral-500">
          Are you sure you want to cancel your subscription? You will keep
          access until the end of your current billing cycle, but you will not
          be charged again after it.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <WizardButton variant="secondary" onClick={close} disabled={pending}>
            Keep my subscription
          </WizardButton>
          <WizardButton
            variant="danger"
            onClick={onConfirmed}
            disabled={pending}
          >
            {pending ? "Cancelling…" : "Cancel my subscription"}
          </WizardButton>
        </div>
      </div>
    </dialog>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WizardButton } from "@/components/projects/WizardButton";
import { deleteProjectGroup } from "@/lib/project-group-client";
import type { ProjectGroupBase } from "@/types/project-group.types";

export function DeleteGroupDialog({
  group,
  redirectTo,
  onOpenChange,
}: {
  group: ProjectGroupBase;
  redirectTo?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  async function handleConfirm() {
    setPending(true);
    setError(null);

    const result = await deleteProjectGroup(group.id);

    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }

    close();

    if (redirectTo) {
      router.push(redirectTo);
    }
    router.refresh();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => onOpenChange(false)}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="delete-group-title"
      className="m-auto w-[calc(100vw-2rem)] max-w-md border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/40"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
            {"// delete group"}
          </span>
          <h2
            id="delete-group-title"
            className="font-display text-2xl leading-none text-neutral-900"
          >
            Delete project group
          </h2>
        </div>

        {error ? (
          <div
            role="alert"
            className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        <p className="text-sm leading-relaxed text-neutral-500">
          Are you sure you want to delete{" "}
          <span className="font-bold text-neutral-900">{group.title}</span>?
          The group will be removed, but its projects will remain in your
          dashboard. This action cannot be undone.
        </p>

        <div className="flex flex-col gap-2 sm:flex-row">
          <WizardButton variant="secondary" onClick={close} disabled={pending}>
            Cancel
          </WizardButton>
          <WizardButton
            variant="danger"
            onClick={() => void handleConfirm()}
            disabled={pending}
          >
            {pending ? "Deleting…" : "Delete"}
          </WizardButton>
        </div>
      </div>
    </dialog>
  );
}

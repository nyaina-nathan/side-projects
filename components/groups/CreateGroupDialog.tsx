"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/auth/FormField";
import { WizardButton } from "@/components/projects/WizardButton";
import { FormTextArea } from "@/components/ui/FormTextArea";
import { createProjectGroup } from "@/lib/project-group-client";

export function CreateGroupDialog({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setTitleError("Title is required.");
      return;
    }

    const trimmedDescription = description.trim();

    setPending(true);
    setError(null);
    setTitleError(null);

    const result = await createProjectGroup({
      title: trimmedTitle,
      ...(trimmedDescription ? { description: trimmedDescription } : {}),
    });

    if (!result.ok) {
      setPending(false);
      setTitleError(result.message);
      return;
    }

    setPending(false);
    close();
    router.refresh();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => onOpenChange(false)}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="create-group-title"
      className="m-auto w-[calc(100vw-2rem)] max-w-lg border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/40"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {"// new group"}
            </span>
            <h2
              id="create-group-title"
              className="font-display text-2xl leading-none text-neutral-900"
            >
              Create a project group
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

        <form
          className="flex flex-col gap-5"
          onSubmit={handleSubmit}
          noValidate
        >
          <FormField
            label="Group name"
            name="title"
            value={title}
            maxLength={255}
            error={titleError ?? undefined}
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleError(null);
            }}
          />

          <FormTextArea
            label="Description"
            name="description"
            placeholder="What do these projects have in common? (optional)"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />

          <div className="flex flex-col gap-2 sm:flex-row">
            <WizardButton
              variant="secondary"
              onClick={close}
              disabled={pending}
            >
              Cancel
            </WizardButton>
            <WizardButton type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create group"}
            </WizardButton>
          </div>
        </form>
      </div>
    </dialog>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WizardCreatingStep } from "@/components/projects/WizardCreatingStep";
import { WizardDescriptionStep } from "@/components/projects/WizardDescriptionStep";
import { WizardGithubStep } from "@/components/projects/WizardGithubStep";
import { WizardNameStep } from "@/components/projects/WizardNameStep";
import {
  WizardSteps,
  type WizardStep,
} from "@/components/projects/WizardSteps";
import { createGithubInstallUrl } from "@/lib/github-client";
import type { InstallUrlResult } from "@/lib/github-client";
import {
  clearPendingProjectId,
  getPendingProjectId,
  setPendingProjectId,
} from "@/lib/pending-project";
import { createProject, deleteProject } from "@/lib/project-client";
import type { CreateProjectResult } from "@/lib/project-client";

export function CreateProjectWizard({
  initialPendingId,
  onOpenChange,
}: {
  initialPendingId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [step, setStep] = useState<WizardStep>(
    initialPendingId ? "github" : "name",
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(initialPendingId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const locked = step === "creating" || busy;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    void dismiss();
  }

  function handleDialogClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) {
      return;
    }

    void dismiss();
  }

  function handleNext() {
    if (!title.trim()) {
      return;
    }

    setError(null);
    setStep("description");
  }

  async function handleCreate(includeDescription: boolean) {
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setStep("name");
      return;
    }

    const trimmedDescription = includeDescription ? description.trim() : "";

    setError(null);
    setStep("creating");
    setBusy(true);

    let result: CreateProjectResult;
    try {
      result = await createProject({
        title: trimmedTitle,
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
      });
    } catch {
      setBusy(false);
      setError("Something went wrong. Please try again.");
      setStep("name");
      return;
    }

    setBusy(false);

    if (!result.ok) {
      setError(result.message);
      setStep("name");
      return;
    }

    setPendingProjectId(result.project.id);
    setPendingId(result.project.id);
    setStep("github");
    router.refresh();
  }

  async function handleConnect() {
    const id = pendingId ?? getPendingProjectId();

    if (!id) {
      setError("We lost track of this project. Please start again.");
      setStep("name");
      return;
    }

    setError(null);
    setBusy(true);

    let result: InstallUrlResult;
    try {
      result = await createGithubInstallUrl(id);
    } catch {
      setBusy(false);
      setError("Something went wrong. Please try again.");
      return;
    }

    if (!result.ok) {
      setBusy(false);

      if (result.status === 404) {
        clearPendingProjectId();
        setPendingId(null);
        setError("This project no longer exists. Please create it again.");
        setStep("name");
        return;
      }

      setError(result.message);
      return;
    }

    clearPendingProjectId();
    window.location.assign(result.install_url);
  }

  async function dismiss() {
    if (locked) {
      return;
    }

    const id = pendingId ?? getPendingProjectId();

    if (id) {
      setBusy(true);

      try {
        await deleteProject(id);
      } catch {
        // Best effort: the id is cleared regardless.
      }

      clearPendingProjectId();
    }

    const dialog = dialogRef.current;

    if (dialog?.open) {
      dialog.close();
    } else {
      onOpenChange(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => onOpenChange(false)}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="create-project-title"
      className="m-auto w-[calc(100vw-2rem)] max-w-md border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/40"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {"// new project"}
            </span>
            <h2
              id="create-project-title"
              className="font-display text-2xl leading-none text-neutral-900"
            >
              Create a project
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void dismiss()}
            disabled={locked}
            aria-label="Close"
            className="flex size-8 shrink-0 items-center justify-center border border-neutral-300 text-neutral-500 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            ✕
          </button>
        </header>

        <WizardSteps current={step} />

        {error ? (
          <div
            role="alert"
            className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        ) : null}

        {step === "name" ? (
          <WizardNameStep
            value={title}
            onChange={(value) => {
              setTitle(value);
              setError(null);
            }}
            onNext={handleNext}
          />
        ) : null}

        {step === "description" ? (
          <WizardDescriptionStep
            value={description}
            pending={busy}
            onChange={setDescription}
            onBack={() => {
              setError(null);
              setStep("name");
            }}
            onCreate={handleCreate}
          />
        ) : null}

        {step === "creating" ? <WizardCreatingStep /> : null}

        {step === "github" ? (
          <WizardGithubStep
            pending={busy}
            onConnect={handleConnect}
            onSkip={() => void dismiss()}
          />
        ) : null}
      </div>
    </dialog>
  );
}

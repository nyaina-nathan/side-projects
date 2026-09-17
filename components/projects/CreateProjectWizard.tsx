"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WizardDescriptionStep } from "@/components/projects/WizardDescriptionStep";
import {
  WizardRepoStep,
  type RepoStatus,
} from "@/components/projects/WizardRepoStep";
import {
  WizardSteps,
  type WizardStep,
} from "@/components/projects/WizardSteps";
import { WizardSubmittingStep } from "@/components/projects/WizardSubmittingStep";
import { WizardTitleStep } from "@/components/projects/WizardTitleStep";
import {
  connectGithubRepo,
  createGithubInstallUrl,
  listGithubRepos,
} from "@/lib/github-client";
import { createProject, deleteProject } from "@/lib/project-client";
import { clearProjectDraft, setProjectDraft } from "@/lib/project-draft";

export function CreateProjectWizard({
  startAtRepo = false,
  initialTitle = "",
  initialDescription = "",
  initialError = null,
  onOpenChange,
}: {
  startAtRepo?: boolean;
  initialTitle?: string;
  initialDescription?: string;
  initialError?: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [step, setStep] = useState<WizardStep>(
    startAtRepo ? "repo" : "title",
  );
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null);
  const [repoStatus, setRepoStatus] = useState<RepoStatus>({ kind: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState(false);

  const locked = step === "submitting" || busy;

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  useEffect(() => {
    if (step !== "repo") {
      return;
    }

    let cancelled = false;

    void listGithubRepos().then((result) => {
      if (cancelled) {
        return;
      }

      if (result.ok) {
        setRepoStatus({ kind: "loaded", repos: result.repos });
      } else if (result.status === 400) {
        setRepoStatus({ kind: "no-installation" });
      } else {
        setRepoStatus({ kind: "error", message: result.message });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [step, reloadToken]);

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

  function handleTitleNext() {
    if (!title.trim()) {
      return;
    }

    setError(null);
    setStep("description");
  }

  function handleDescriptionNext() {
    setError(null);
    setRepoStatus({ kind: "loading" });
    setStep("repo");
  }

  function handleRetry() {
    setRepoStatus({ kind: "loading" });
    setReloadToken((token) => token + 1);
  }

  function handleBack() {
    setError(null);
    setStep((current) => (current === "repo" ? "description" : "title"));
  }

  function closeAndNotify() {
    const dialog = dialogRef.current;

    if (dialog?.open) {
      dialog.close();
    } else {
      onOpenChange(false);
    }
  }

  async function finish(repoFullName: string | null) {
    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setStep("title");
      return;
    }

    const trimmedDescription = description.trim();

    setError(null);
    setStep("submitting");
    setBusy(true);

    const created = await createProject({
      title: trimmedTitle,
      ...(trimmedDescription ? { description: trimmedDescription } : {}),
    });

    if (!created.ok) {
      setBusy(false);
      setError(created.message);
      setStep("title");
      return;
    }

    const projectId = created.project.id;

    if (repoFullName) {
      const linked = await connectGithubRepo(projectId, repoFullName);

      if (!linked.ok) {
        await deleteProject(projectId);
        setBusy(false);
        setError(linked.message);
        setStep("repo");
        return;
      }
    }

    setBusy(false);
    clearProjectDraft();
    closeAndNotify();
    router.refresh();
  }

  async function handleConnect() {
    setError(null);
    setBusy(true);
    setProjectDraft({
      title: title.trim(),
      description: description.trim(),
    });

    const result = await createGithubInstallUrl();

    if (!result.ok) {
      setBusy(false);
      setError(result.message);
      return;
    }

    window.location.assign(result.install_url);
  }

  async function dismiss() {
    if (locked) {
      return;
    }

    clearProjectDraft();
    closeAndNotify();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={() => onOpenChange(false)}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="create-project-title"
      className="m-auto w-[calc(100vw-2rem)] max-w-lg border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/40"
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

        {step === "title" ? (
          <WizardTitleStep
            value={title}
            onChange={(value) => {
              setTitle(value);
              setError(null);
            }}
            onNext={handleTitleNext}
          />
        ) : null}

        {step === "description" ? (
          <WizardDescriptionStep
            value={description}
            onChange={(value) => {
              setDescription(value);
              setError(null);
            }}
            onBack={handleBack}
            onNext={handleDescriptionNext}
          />
        ) : null}

        {step === "repo" ? (
          <WizardRepoStep
            status={repoStatus}
            selected={selectedRepo}
            pending={busy}
            onSelect={(fullName) => {
              setSelectedRepo(fullName);
              setError(null);
            }}
            onBack={handleBack}
            onSkip={() => void finish(null)}
            onSubmit={() => void finish(selectedRepo)}
            onRetry={handleRetry}
            onConnect={() => void handleConnect()}
          />
        ) : null}

        {step === "submitting" ? <WizardSubmittingStep /> : null}
      </div>
    </dialog>
  );
}

import { RepoList } from "@/components/projects/RepoList";
import { WizardButton } from "@/components/projects/WizardButton";
import type { GithubRepo } from "@/types/github.types";

export type RepoStatus =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "no-installation" }
  | { kind: "loaded"; repos: GithubRepo[] };

export function WizardRepoStep({
  status,
  selected,
  pending,
  onSelect,
  onBack,
  onSkip,
  onSubmit,
  onRetry,
  onConnect,
}: {
  status: RepoStatus;
  selected: string | null;
  pending: boolean;
  onSelect: (fullName: string) => void;
  onBack: () => void;
  onSkip: () => void;
  onSubmit: () => void;
  onRetry: () => void;
  onConnect: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold tracking-tight text-neutral-900">
          Link a GitHub repository
        </h3>
        <p className="text-xs leading-relaxed text-neutral-500">
          Pick the repo that powers this project so its commits show up on your
          dashboard. You can skip this and link one later.
        </p>
      </div>

      {status.kind === "loading" ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 border border-dashed border-neutral-300 bg-neutral-50 p-4"
        >
          <span
            aria-hidden
            className="size-5 animate-spin border-2 border-neutral-300 border-t-neutral-900"
          />
          <p className="text-xs text-neutral-500">Loading your repositories…</p>
        </div>
      ) : null}

      {status.kind === "error" ? (
        <div className="flex flex-col gap-3">
          <p
            role="alert"
            className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
          >
            {status.message}
          </p>
          <WizardButton
            variant="secondary"
            onClick={onRetry}
            disabled={pending}
          >
            Retry
          </WizardButton>
        </div>
      ) : null}

      {status.kind === "no-installation" ? (
        <div className="flex flex-col gap-3 border border-dashed border-neutral-300 bg-neutral-50 p-4">
          <p className="text-xs leading-relaxed text-neutral-500">
            Connect the GitHub App to choose a repository. We&apos;ll bring you
            right back here.
          </p>
          <WizardButton onClick={onConnect} disabled={pending}>
            Connect GitHub
          </WizardButton>
        </div>
      ) : null}

      {status.kind === "loaded" && status.repos.length === 0 ? (
        <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-500">
          No repositories are available for your GitHub installation.
        </p>
      ) : null}

      {status.kind === "loaded" && status.repos.length > 0 ? (
        <RepoList
          repos={status.repos}
          selected={selected}
          onSelect={onSelect}
        />
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row">
        <WizardButton variant="secondary" onClick={onBack} disabled={pending}>
          Back
        </WizardButton>
        <WizardButton variant="secondary" onClick={onSkip} disabled={pending}>
          Skip
        </WizardButton>
        <WizardButton
          onClick={onSubmit}
          disabled={pending || selected === null}
        >
          Create project
        </WizardButton>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FormField } from "@/components/auth/FormField";
import { RepoChoiceOption } from "@/components/projects/RepoChoiceOption";
import { RepoList } from "@/components/projects/RepoList";
import { WizardButton } from "@/components/projects/WizardButton";
import { FormTextArea } from "@/components/ui/FormTextArea";
import {
  connectGithubRepo,
  disconnectGithubRepo,
  getGithubConnection,
  listGithubRepos,
} from "@/lib/github-client";
import { updateProject } from "@/lib/project-client";
import type { GithubRepo } from "@/types/github.types";
import type { HomeProject } from "@/types/home.types";
import type { UpdateProjectInput } from "@/types/project.types";

type RepoMode = "loading" | "ready" | "no-installation" | "error";

const REPO_NAME = "edit-repo";

export function EditProjectDialog({
  project,
  onOpenChange,
}: {
  project: HomeProject;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description ?? "");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [repoMode, setRepoMode] = useState<RepoMode>("loading");
  const [repoError, setRepoError] = useState<string | null>(null);
  const [repos, setRepos] = useState<GithubRepo[]>([]);
  const [currentRepo, setCurrentRepo] = useState<string | null>(null);
  const [selectedRepo, setSelectedRepo] = useState<string | null>(null);
  const [removeRepo, setRemoveRepo] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getGithubConnection(project.id), listGithubRepos()]).then(
      ([connection, reposResult]) => {
        if (cancelled) {
          return;
        }

        let current: string | null = null;

        if (connection.ok && connection.connection.connected) {
          current = `${connection.connection.repo_owner}/${connection.connection.repo_name}`;
        }

        setCurrentRepo(current);
        setSelectedRepo((previous) => previous ?? current);
        setRemoveRepo(false);

        if (reposResult.ok) {
          setRepos(reposResult.repos);
          setRepoError(null);
          setRepoMode("ready");
        } else if (reposResult.status === 400) {
          setRepos([]);
          setRepoError(null);
          setRepoMode(current ? "ready" : "no-installation");
        } else {
          setRepos([]);
          setRepoError(reposResult.message);
          setRepoMode("error");
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [project.id, reloadToken]);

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

  function selectRepo(fullName: string) {
    setSelectedRepo(fullName);
    setRemoveRepo(false);
    setError(null);
  }

  function selectRemove() {
    setRemoveRepo(true);
    setSelectedRepo(null);
    setError(null);
  }

  function handleRetry() {
    setRepoMode("loading");
    setRepoError(null);
    setReloadToken((token) => token + 1);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = title.trim();

    if (!trimmedTitle) {
      setTitleError("Title is required.");
      return;
    }

    const originalDescription = project.description ?? "";
    const trimmedDescription = description.trim();

    const titleChanged = trimmedTitle !== project.title;
    const descriptionChanged = trimmedDescription !== originalDescription;
    const repoChanged = removeRepo
      ? currentRepo !== null
      : selectedRepo !== currentRepo;

    if (!titleChanged && !descriptionChanged && !repoChanged) {
      close();
      return;
    }

    setPending(true);
    setError(null);
    setTitleError(null);

    if (titleChanged || descriptionChanged) {
      const patch: UpdateProjectInput = {};
      if (titleChanged) {
        patch.title = trimmedTitle;
      }
      if (descriptionChanged) {
        patch.description = trimmedDescription;
      }

      const result = await updateProject(project.id, patch);

      if (!result.ok) {
        setPending(false);
        if (result.status === 409) {
          setTitleError(result.message);
        } else {
          setError(result.message);
        }
        return;
      }
    }

    if (repoChanged) {
      if (removeRepo) {
        const result = await disconnectGithubRepo(project.id);

        if (!result.ok) {
          setPending(false);
          setError(
            `Your changes were saved, but the repository could not be removed. ${result.message}`,
          );
          return;
        }
      } else if (selectedRepo) {
        const result = await connectGithubRepo(project.id, selectedRepo);

        if (!result.ok) {
          setPending(false);
          setError(
            `Your changes were saved, but the repository could not be linked. ${result.message}`,
          );
          return;
        }
      }
    }

    setPending(false);
    close();
    router.refresh();
  }

  const currentInList =
    currentRepo !== null && repos.some((repo) => repo.full_name === currentRepo);

  return (
    <dialog
      ref={dialogRef}
      onClose={() => onOpenChange(false)}
      onCancel={handleCancel}
      onClick={handleDialogClick}
      aria-labelledby="edit-project-title"
      className="m-auto w-[calc(100vw-2rem)] max-w-lg border border-neutral-900 bg-white p-0 text-neutral-900 shadow-[8px_8px_0_0_var(--color-neutral-900)] backdrop:bg-neutral-900/40"
    >
      <div className="flex flex-col gap-6 p-6 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
              {"// edit project"}
            </span>
            <h2
              id="edit-project-title"
              className="font-display text-2xl leading-none text-neutral-900"
            >
              Edit project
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
            label="Project name"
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
            placeholder="What is this project about? (optional)"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />

          <div className="flex flex-col gap-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500">
              Repository
            </span>

            {repoMode === "loading" ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-3 border border-dashed border-neutral-300 bg-neutral-50 p-4"
              >
                <span
                  aria-hidden
                  className="size-5 animate-spin border-2 border-neutral-300 border-t-neutral-900"
                />
                <p className="text-xs text-neutral-500">
                  Loading your repositories…
                </p>
              </div>
            ) : null}

            {repoMode === "error" ? (
              <div className="flex flex-col gap-3">
                <p
                  role="alert"
                  className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {repoError ?? "Something went wrong. Please try again."}
                </p>
                <WizardButton
                  variant="secondary"
                  onClick={handleRetry}
                  disabled={pending}
                >
                  Retry
                </WizardButton>
              </div>
            ) : null}

            {repoMode === "no-installation" ? (
              <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-500">
                Connect the GitHub App from a new project to link a repository.
              </p>
            ) : null}

            {repoMode === "ready" ? (
              <div className="flex flex-col gap-3">
                {repos.length > 0 ? (
                  <RepoList
                    name={REPO_NAME}
                    repos={repos}
                    selected={removeRepo ? null : selectedRepo}
                    onSelect={selectRepo}
                  />
                ) : (
                  <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-500">
                    No repositories are available for your installation.
                  </p>
                )}

                {currentRepo && !currentInList ? (
                  <RepoChoiceOption
                    name={REPO_NAME}
                    value={currentRepo}
                    label={currentRepo}
                    hint="Keep the currently linked repository."
                    selected={!removeRepo && selectedRepo === currentRepo}
                    onSelect={selectRepo}
                  />
                ) : null}

                {currentRepo ? (
                  <RepoChoiceOption
                    name={REPO_NAME}
                    value="__none__"
                    label="Remove repository"
                    hint="Unlink this project and delete its synced commits."
                    selected={removeRepo}
                    onSelect={selectRemove}
                  />
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <WizardButton
              variant="secondary"
              onClick={close}
              disabled={pending}
            >
              Cancel
            </WizardButton>
            <WizardButton type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </WizardButton>
          </div>
        </form>
      </div>
    </dialog>
  );
}

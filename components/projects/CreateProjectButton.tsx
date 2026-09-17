"use client";

import { useEffect, useRef, useState } from "react";
import { CreateProjectWizard } from "@/components/projects/CreateProjectWizard";
import { getProjectDraft } from "@/lib/project-draft";

const GITHUB_ERROR_MESSAGES: Record<string, string> = {
  cancelled: "GitHub connection was cancelled.",
  github_unauthorized:
    "GitHub authorization failed. Please try connecting again.",
  github_unavailable:
    "GitHub is unavailable right now. Please try again later.",
  invalid_state: "The GitHub connection expired. Please try again.",
  user_mismatch:
    "The GitHub connection did not match your account. Please try again.",
  missing_installation:
    "No GitHub installation was found. Please connect GitHub first.",
  unknown: "Something went wrong while connecting GitHub. Please try again.",
};

type WizardSession = {
  key: number;
  startAtRepo: boolean;
  title: string;
  description: string;
  error: string | null;
};

export function CreateProjectButton() {
  const [session, setSession] = useState<WizardSession | null>(null);
  const autoOpened = useRef(false);

  useEffect(() => {
    if (autoOpened.current) {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const errorCode = params.get("github_error");
    const draft = getProjectDraft();
    const initialError = errorCode
      ? (GITHUB_ERROR_MESSAGES[errorCode] ?? GITHUB_ERROR_MESSAGES.unknown)
      : null;

    if (draft || initialError) {
      autoOpened.current = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSession({
        key: Date.now(),
        startAtRepo: true,
        title: draft?.title ?? "",
        description: draft?.description ?? "",
        error: initialError,
      });
    }

    if (errorCode) {
      params.delete("github_error");
      const query = params.toString();
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${query ? `?${query}` : ""}`,
      );
    }
  }, []);

  function openWizard() {
    setSession({
      key: Date.now(),
      startAtRepo: false,
      title: "",
      description: "",
      error: null,
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openWizard}
        className="h-11 w-full border border-neutral-900 bg-neutral-900 px-6 text-xs font-bold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-neutral-900 sm:w-auto"
      >
        + New Project
      </button>
      {session ? (
        <CreateProjectWizard
          key={session.key}
          startAtRepo={session.startAtRepo}
          initialTitle={session.title}
          initialDescription={session.description}
          initialError={session.error}
          onOpenChange={(open) => {
            if (!open) {
              setSession(null);
            }
          }}
        />
      ) : null}
    </>
  );
}

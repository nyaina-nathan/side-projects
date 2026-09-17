"use client";

import { useState } from "react";
import { CreateProjectWizard } from "@/components/projects/CreateProjectWizard";
import { getPendingProjectId } from "@/lib/pending-project";

type WizardSession = {
  key: number;
  pendingId: string | null;
};

export function CreateProjectButton() {
  const [session, setSession] = useState<WizardSession | null>(null);

  function openWizard() {
    setSession({ key: Date.now(), pendingId: getPendingProjectId() });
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
          initialPendingId={session.pendingId}
          onOpenChange={(next) => {
            if (!next) {
              setSession(null);
            }
          }}
        />
      ) : null}
    </>
  );
}

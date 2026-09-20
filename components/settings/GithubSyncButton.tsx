"use client";

import { useState } from "react";
import { createGithubInstallUrl } from "@/lib/github-client";

export function GithubSyncButton() {
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);

    const result = await createGithubInstallUrl();

    if (!result.ok) {
      setError(result.message);
      return;
    }

    window.location.assign(result.install_url);
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={handleClick}
        className="border border-neutral-300 bg-neutral-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-700 transition hover:bg-neutral-100"
      >
        Github sync
      </button>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

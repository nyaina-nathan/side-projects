"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { syncGithubConnection } from "@/lib/github-client";

export function SyncProjectButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSync() {
    if (pending) {
      return;
    }

    setPending(true);
    setError(null);

    const result = await syncGithubConnection(projectId);

    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }

    setPending(false);
    router.refresh();
  }

  return (
    <div className="mt-4 flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => void handleSync()}
        disabled={pending}
        className="border border-[#333] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#333] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Syncing..." : "Sync"}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

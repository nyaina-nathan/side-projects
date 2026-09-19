"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestSummary } from "@/lib/summary-client";

export function RequestSummaryButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRequest() {
    if (pending) {
      return;
    }

    setPending(true);
    setError(null);

    const result = await requestSummary(projectId);

    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }

    setPending(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={() => void handleRequest()}
        disabled={pending}
        className="border border-[#333] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#333] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Requesting..." : "Request summary"}
      </button>
      {error ? (
        <p role="alert" className="text-right text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

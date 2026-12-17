"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { removeProjectFromGroup } from "@/lib/project-group-client";

export function RemoveProjectButton({
  groupId,
  projectId,
}: {
  groupId: string;
  projectId: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRemove() {
    setPending(true);
    setError(null);

    const result = await removeProjectFromGroup(groupId, projectId);

    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }

    setPending(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void handleRemove()}
        disabled={pending}
        className="border border-red-300 bg-red-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Removing…" : "Remove from group"}
      </button>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

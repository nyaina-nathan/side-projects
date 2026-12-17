"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { addProjectToGroup } from "@/lib/project-group-client";

export function AddProjectToGroup({
  groupId,
  projects,
}: {
  groupId: string;
  projects: { id: string; title: string }[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (projects.length === 0) {
    return (
      <p className="border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs leading-relaxed text-neutral-500">
        All of your projects are already in a group. Create a new project or
        remove one from another group to add it here.
      </p>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selected) {
      return;
    }

    setPending(true);
    setError(null);

    const result = await addProjectToGroup(groupId, selected);

    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }

    setPending(false);
    setSelected("");
    router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-2">
          <label
            htmlFor="add-project-to-group"
            className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500"
          >
            Project
          </label>
          <select
            id="add-project-to-group"
            name="project_id"
            value={selected}
            onChange={(event) => {
              setSelected(event.target.value);
              setError(null);
            }}
            disabled={pending}
            className="h-11 w-full border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <option value="">Select a project…</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={pending || !selected}
          className="h-11 border border-neutral-900 bg-neutral-900 px-5 text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Adding…" : "Add to group"}
        </button>
      </div>
      {error ? (
        <p
          role="alert"
          className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
        >
          {error}
        </p>
      ) : null}
    </form>
  );
}

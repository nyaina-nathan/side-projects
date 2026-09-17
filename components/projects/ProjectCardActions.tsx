"use client";

import { useState } from "react";
import { DeleteProjectDialog } from "@/components/projects/DeleteProjectDialog";
import { EditProjectDialog } from "@/components/projects/EditProjectDialog";
import type { HomeProject } from "@/types/home.types";

export function ProjectCardActions({ project }: { project: HomeProject }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="flex-1 border border-neutral-300 bg-neutral-50 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-700 transition hover:bg-neutral-100"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => setDeleting(true)}
          className="flex-1 border border-red-300 bg-red-50 px-3 py-2 text-xs font-bold uppercase tracking-[0.14em] text-red-700 transition hover:bg-red-100"
        >
          Delete
        </button>
      </div>

      {editing ? (
        <EditProjectDialog
          project={project}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(false);
            }
          }}
        />
      ) : null}

      {deleting ? (
        <DeleteProjectDialog
          project={project}
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(false);
            }
          }}
        />
      ) : null}
    </>
  );
}

"use client";

import { useState } from "react";
import { CreateGroupDialog } from "@/components/groups/CreateGroupDialog";

export function CreateGroupButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 w-full border border-neutral-900 bg-neutral-900 px-6 text-xs font-bold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-neutral-900 sm:w-auto"
      >
        + New Group
      </button>
      {open ? (
        <CreateGroupDialog
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              setOpen(false);
            }
          }}
        />
      ) : null}
    </>
  );
}

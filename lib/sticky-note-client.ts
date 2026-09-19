import type {
  CreateStickyNoteInput,
  StickyNote,
} from "@/types/sticky-note.types";

export type CreateStickyNoteResult =
  | { ok: true; note: StickyNote }
  | { ok: false; status: number; message: string };

export type UpdateStickyNoteResult =
  | { ok: true; note: StickyNote }
  | { ok: false; status: number; message: string };

export type DeleteStickyNoteResult =
  | { ok: true }
  | { ok: false; status: number; message: string };

async function readErrorMessage(response: Response): Promise<string> {
  const data = (await response.json().catch(() => undefined)) as
    | { error?: { message?: string } }
    | undefined;

  return data?.error?.message ?? "Something went wrong. Please try again.";
}

export async function createStickyNote(
  projectId: string,
  input: CreateStickyNoteInput,
): Promise<CreateStickyNoteResult> {
  try {
    const response = await fetch(`/api/projects/${projectId}/sticky-notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, note: (await response.json()) as StickyNote };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function updateStickyNote(
  noteId: string,
  content: string,
): Promise<UpdateStickyNoteResult> {
  try {
    const response = await fetch(`/api/sticky-notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ content }),
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true, note: (await response.json()) as StickyNote };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

export async function deleteStickyNote(
  noteId: string,
): Promise<DeleteStickyNoteResult> {
  try {
    const response = await fetch(`/api/sticky-notes/${noteId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: await readErrorMessage(response),
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Network error. Please try again.",
    };
  }
}

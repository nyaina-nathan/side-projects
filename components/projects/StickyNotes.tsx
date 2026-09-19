"use client";

import { useState } from "react";
import {
  createStickyNote,
  deleteStickyNote,
  updateStickyNote,
} from "@/lib/sticky-note-client";
import type { StickyNote } from "@/types/sticky-note.types";

export function StickyNotes({
  projectId,
  initialNotes,
}: {
  projectId: string;
  initialNotes: StickyNote[];
}) {
  const [notes, setNotes] = useState(initialNotes);
  const [creating, setCreating] = useState(false);
  const [content, setContent] = useState("");
  const [createPending, setCreatePending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [pendingNoteId, setPendingNoteId] = useState<string | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<StickyNote | null>(null);
  const [actionError, setActionError] = useState<{
    noteId: string;
    message: string;
  } | null>(null);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!content.trim() || createPending) {
      return;
    }

    setCreatePending(true);
    setError(null);

    const result = await createStickyNote(projectId, { content });

    if (!result.ok) {
      setCreatePending(false);
      setError(result.message);
      return;
    }

    setNotes((current) => [result.note, ...current]);
    setContent("");
    setCreating(false);
    setCreatePending(false);
  }

  function startEditing(note: StickyNote) {
    setEditingId(note.id);
    setEditContent(note.content);
    setActionError(null);
  }

  function cancelEditing() {
    if (pendingNoteId) {
      return;
    }

    setEditingId(null);
    setEditContent("");
    setActionError(null);
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>, noteId: string) {
    event.preventDefault();

    if (!editContent.trim() || pendingNoteId) {
      return;
    }

    setPendingNoteId(noteId);
    setActionError(null);

    const result = await updateStickyNote(noteId, editContent);

    if (!result.ok) {
      setPendingNoteId(null);
      setActionError({ noteId, message: result.message });
      return;
    }

    setNotes((current) =>
      current.map((note) => (note.id === noteId ? result.note : note)),
    );
    setEditingId(null);
    setEditContent("");
    setPendingNoteId(null);
  }

  async function handleDelete(noteId: string) {
    if (pendingNoteId) {
      return;
    }

    setPendingNoteId(noteId);
    setActionError(null);

    const result = await deleteStickyNote(noteId);

    if (!result.ok) {
      setPendingNoteId(null);
      setActionError({ noteId, message: result.message });
      return;
    }

    setNotes((current) => current.filter((note) => note.id !== noteId));
    setDeleteCandidate(null);
    if (editingId === noteId) {
      setEditingId(null);
      setEditContent("");
    }
    setPendingNoteId(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {notes.length === 0 ? (
        <div className="rounded-md border-2 border-[#fbbf24] bg-[#fffbeb] p-5">
          <p className="text-sm italic text-[#999]">No note yet.</p>
        </div>
      ) : (
        notes.map((note) => (
          <article
            key={note.id}
            className="rounded-md border-2 border-[#fbbf24] bg-[#fffbeb] p-5"
          >
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.5px] text-[#666]">
              Note to Future Self
            </h3>
            {editingId === note.id ? (
              <form onSubmit={(event) => void handleUpdate(event, note.id)}>
                <textarea
                  value={editContent}
                  onChange={(event) => setEditContent(event.target.value)}
                  disabled={pendingNoteId === note.id}
                  rows={4}
                  autoFocus
                  className="w-full resize-y border border-[#e5c15b] bg-white p-3 text-sm leading-[1.6] text-[#333] outline-none focus:border-[#333]"
                />
                {actionError?.noteId === note.id ? (
                  <p role="alert" className="mt-2 text-xs text-red-700">
                    {actionError.message}
                  </p>
                ) : null}
                <div className="mt-3 flex gap-2">
                  <button
                    type="submit"
                    disabled={pendingNoteId === note.id || !editContent.trim()}
                    className="border border-[#333] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#333] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pendingNoteId === note.id ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditing}
                    disabled={pendingNoteId === note.id}
                    className="px-3 py-1.5 text-xs text-[#666] underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p className="text-sm leading-[1.6] italic text-[#333]">{note.content}</p>
                {actionError?.noteId === note.id ? (
                  <p role="alert" className="mt-2 text-xs text-red-700">
                    {actionError.message}
                  </p>
                ) : null}
                <div className="mt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => startEditing(note)}
                    disabled={pendingNoteId !== null}
                    className="text-xs text-[#666] underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteCandidate(note);
                      setActionError(null);
                    }}
                    disabled={pendingNoteId !== null}
                    className="text-xs text-red-700 underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pendingNoteId === note.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </>
            )}
          </article>
        ))
      )}

      {creating ? (
        <form
          onSubmit={handleCreate}
          className="rounded-md border-2 border-[#fbbf24] bg-[#fffbeb] p-5"
        >
          <label
            htmlFor="new-sticky-note"
            className="mb-3 block text-xs font-semibold uppercase tracking-[0.5px] text-[#666]"
          >
            New Note
          </label>
          <textarea
            id="new-sticky-note"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            disabled={createPending}
            rows={4}
            autoFocus
            className="w-full resize-y border border-[#e5c15b] bg-white p-3 text-sm leading-[1.6] text-[#333] outline-none focus:border-[#333]"
            placeholder="Leave a reminder for your future self..."
          />
          {error ? (
            <p role="alert" className="mt-2 text-xs text-red-700">
              {error}
            </p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              disabled={createPending || !content.trim()}
              className="border border-[#333] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#333] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {createPending ? "Saving..." : "Save note"}
            </button>
            <button
              type="button"
              disabled={createPending}
              onClick={() => {
                setCreating(false);
                setContent("");
                setError(null);
              }}
              className="px-3 py-1.5 text-xs text-[#666] underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => {
            setCreating(true);
            setError(null);
          }}
          className="self-start text-xs text-[#666] underline"
        >
          + Add note
        </button>
      )}

      {deleteCandidate ? (
        <div
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#333]/40 px-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !pendingNoteId) {
              setDeleteCandidate(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-note-title"
            className="w-full max-w-md border border-[#333] bg-white p-6 text-[#333] shadow-[6px_6px_0_0_#333]"
          >
            <h2 id="delete-note-title" className="text-base font-semibold">
              Delete this note?
            </h2>
            <p className="mt-3 max-h-32 overflow-y-auto text-sm leading-relaxed text-[#666]">
              “{deleteCandidate.content}”
            </p>
            <p className="mt-3 text-xs text-[#999]">
              This action cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                disabled={pendingNoteId !== null}
                className="border border-[#ddd] bg-white px-3 py-1.5 text-xs text-[#666] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleDelete(deleteCandidate.id)}
                disabled={pendingNoteId !== null}
                className="border border-red-700 bg-red-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pendingNoteId === deleteCandidate.id ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

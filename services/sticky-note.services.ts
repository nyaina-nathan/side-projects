import { forbidden, notFound } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { findOwnedProject } from "@/services/project.services";
import type {
  CreateStickyNoteInput,
  StickyNote,
  StickyNoteList,
  UpdateStickyNoteInput,
} from "@/types/sticky-note.types";

type StickyNoteRecord = {
  id: string;
  content: string;
  created_at: Date;
  updated_at: Date;
};

function toStickyNote(note: StickyNoteRecord): StickyNote {
  return {
    id: note.id,
    content: note.content,
    created_at: note.created_at.toISOString(),
    updated_at: note.updated_at.toISOString(),
  };
}

async function findOwnedStickyNote(userId: string, noteId: string) {
  const note = await prisma.sticky_notes.findUnique({
    where: { id: noteId },
    include: { projects: { select: { user_id: true } } },
  });

  if (!note) {
    throw notFound("Sticky note not found", "sticky-notes");
  }

  if (note.projects.user_id !== userId) {
    throw forbidden();
  }

  return note;
}

export async function listStickyNotes(
  userId: string,
  projectId: string,
): Promise<StickyNoteList> {
  await findOwnedProject(userId, projectId);

  const notes = await prisma.sticky_notes.findMany({
    where: { project_id: projectId },
    orderBy: { created_at: "desc" },
  });

  return { sticky_notes: notes.map(toStickyNote) };
}

export async function createStickyNote(
  userId: string,
  projectId: string,
  input: CreateStickyNoteInput,
): Promise<StickyNote> {
  await findOwnedProject(userId, projectId);

  const note = await prisma.sticky_notes.create({
    data: { project_id: projectId, content: input.content },
  });

  return toStickyNote(note);
}

export async function updateStickyNote(
  userId: string,
  noteId: string,
  input: UpdateStickyNoteInput,
): Promise<StickyNote> {
  await findOwnedStickyNote(userId, noteId);

  const note = await prisma.sticky_notes.update({
    where: { id: noteId },
    data: { content: input.content },
  });

  return toStickyNote(note);
}

export async function deleteStickyNote(
  userId: string,
  noteId: string,
): Promise<void> {
  await findOwnedStickyNote(userId, noteId);
  await prisma.sticky_notes.delete({ where: { id: noteId } });
}

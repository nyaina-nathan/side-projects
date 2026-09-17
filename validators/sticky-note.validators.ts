import { z } from "zod";
import { notFound } from "@/lib/errors";
import type {
  CreateStickyNoteInput,
  UpdateStickyNoteInput,
} from "@/types/sticky-note.types";
import { validate } from "@/validators/validation";

const STICKY_NOTE_FIELDS = ["content"] as const;

const stickyNoteSchema = z.strictObject({
  content: z.string().trim().min(1),
});

const uuidSchema = z.uuid();

export function validateCreateStickyNote(
  body: unknown,
): CreateStickyNoteInput {
  return validate(stickyNoteSchema, body, STICKY_NOTE_FIELDS, "sticky-notes");
}

export function validateUpdateStickyNote(
  body: unknown,
): UpdateStickyNoteInput {
  return validate(stickyNoteSchema, body, STICKY_NOTE_FIELDS, "sticky-notes");
}

export function validateStickyNoteId(value: unknown): string {
  const result = uuidSchema.safeParse(value);

  if (!result.success) {
    throw notFound("Sticky note not found", "sticky-notes");
  }

  return result.data;
}

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import {
  deleteStickyNote,
  updateStickyNote,
} from "@/services/sticky-note.services";
import {
  validateStickyNoteId,
  validateUpdateStickyNote,
} from "@/validators/sticky-note.validators";

type RouteParams = { params: Promise<{ id: string }> };

export const PATCH = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const noteId = validateStickyNoteId((await params).id);
    const body = await request.json().catch(() => undefined);
    const input = validateUpdateStickyNote(body);
    const note = await updateStickyNote(userId, noteId, input);

    return NextResponse.json(note);
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const noteId = validateStickyNoteId((await params).id);
    await deleteStickyNote(userId, noteId);

    return new NextResponse(null, { status: 204 });
  },
);

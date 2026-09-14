import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import {
  createStickyNote,
  listStickyNotes,
} from "@/services/sticky-note.services";
import { validateProjectId } from "@/validators/project.validators";
import { validateCreateStickyNote } from "@/validators/sticky-note.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const result = await listStickyNotes(userId, projectId);

    return NextResponse.json(result);
  },
);

export const POST = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const body = await request.json().catch(() => undefined);
    const input = validateCreateStickyNote(body);
    const note = await createStickyNote(userId, projectId, input);

    return NextResponse.json(note, { status: 201 });
  },
);

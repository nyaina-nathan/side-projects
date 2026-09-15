import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import {
  deleteProject,
  getProject,
  updateProject,
} from "@/services/project.services";
import {
  validateProjectId,
  validateUpdateProject,
} from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const project = await getProject(userId, projectId);

    return NextResponse.json(project);
  },
);

export const PATCH = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const body = await request.json().catch(() => undefined);
    const input = validateUpdateProject(body);
    const project = await updateProject(userId, projectId, input);

    return NextResponse.json(project);
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    await deleteProject(userId, projectId);

    return new NextResponse(null, { status: 204 });
  },
);

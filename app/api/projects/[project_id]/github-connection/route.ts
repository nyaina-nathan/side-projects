import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import {
  deleteGithubConnection,
  getGithubConnection,
} from "@/services/github.services";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const status = await getGithubConnection(userId, projectId);

    return NextResponse.json(status);
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    await deleteGithubConnection(userId, projectId);

    return new NextResponse(null, { status: 204 });
  },
);

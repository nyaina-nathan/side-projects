import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import {
  addProjectToGroup,
  removeProjectFromGroup,
} from "@/services/project-group.services";
import { validateGroupId } from "@/validators/project-group.validators";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = {
  params: Promise<{ group_id: string; project_id: string }>;
};

export const POST = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const { group_id, project_id } = await params;
    const groupId = validateGroupId(group_id);
    const projectId = validateProjectId(project_id);
    const membership = await addProjectToGroup(userId, groupId, projectId);

    return NextResponse.json(membership, { status: 201 });
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const { group_id, project_id } = await params;
    const groupId = validateGroupId(group_id);
    const projectId = validateProjectId(project_id);
    await removeProjectFromGroup(userId, groupId, projectId);

    return new NextResponse(null, { status: 204 });
  },
);

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import {
  deleteProjectGroup,
  getProjectGroup,
  updateProjectGroup,
} from "@/services/project-group.services";
import {
  validateGroupId,
  validateUpdateProjectGroup,
} from "@/validators/project-group.validators";

type RouteParams = { params: Promise<{ group_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const groupId = validateGroupId((await params).group_id);
    const group = await getProjectGroup(userId, groupId);

    return NextResponse.json(group);
  },
);

export const PATCH = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const groupId = validateGroupId((await params).group_id);
    const body = await request.json().catch(() => undefined);
    const input = validateUpdateProjectGroup(body);
    const group = await updateProjectGroup(userId, groupId, input);

    return NextResponse.json(group);
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const groupId = validateGroupId((await params).group_id);
    await deleteProjectGroup(userId, groupId);

    return new NextResponse(null, { status: 204 });
  },
);

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import {
  createProjectGroup,
  listProjectGroups,
} from "@/services/project-group.services";
import {
  validateCreateProjectGroup,
  validateListProjectGroups,
} from "@/validators/project-group.validators";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const input = validateListProjectGroups(request.nextUrl.searchParams);
  const result = await listProjectGroups(userId, input);

  return NextResponse.json(result);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const body = await request.json().catch(() => undefined);
  const input = validateCreateProjectGroup(body);
  const group = await createProjectGroup(userId, input);

  return NextResponse.json(group, { status: 201 });
});

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { createProject, listProjects } from "@/services/project.services";
import {
  validateCreateProject,
  validateListProjects,
} from "@/validators/project.validators";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const input = validateListProjects(request.nextUrl.searchParams);
  const result = await listProjects(userId, input);

  return NextResponse.json(result);
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const body = await request.json().catch(() => undefined);
  const input = validateCreateProject(body);
  const project = await createProject(userId, input);

  return NextResponse.json(project, { status: 201 });
});

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { createGithubInstallUrl } from "@/services/github.services";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const POST = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const result = await createGithubInstallUrl(userId, projectId);

    return NextResponse.json(result);
  },
);

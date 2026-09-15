import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { listGithubCommits } from "@/services/github.services";
import { validateListCommits } from "@/validators/github.validators";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const input = validateListCommits(request.nextUrl.searchParams);
    const result = await listGithubCommits(userId, projectId, input);

    return NextResponse.json(result);
  },
);

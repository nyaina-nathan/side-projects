import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { checkRateLimit } from "@/lib/rate-limit";
import { listGithubCommits } from "@/services/github.services";
import { validateListCommits } from "@/validators/github.validators";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

const RATE_LIMIT = { windowMs: 60_000, maxRequests: 60 };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    checkRateLimit(`github-commits:${userId}:${projectId}`, RATE_LIMIT);
    const input = validateListCommits(request.nextUrl.searchParams);
    const result = await listGithubCommits(userId, projectId, input);

    return NextResponse.json(result);
  },
);

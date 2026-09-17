import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { checkRateLimit } from "@/lib/rate-limit";
import { syncGithubConnection } from "@/services/github.services";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

const RATE_LIMIT = { windowMs: 60_000, maxRequests: 10 };

export const POST = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    checkRateLimit(`github-sync:${userId}:${projectId}`, RATE_LIMIT);
    const result = await syncGithubConnection(userId, projectId);

    return NextResponse.json(result);
  },
);

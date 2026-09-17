import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  connectGithubRepo,
  deleteGithubConnection,
  getGithubConnection,
} from "@/services/github.services";
import { validateConnectGithubRepo } from "@/validators/github.validators";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

const READ_RATE_LIMIT = { windowMs: 60_000, maxRequests: 60 };
const WRITE_RATE_LIMIT = { windowMs: 60_000, maxRequests: 10 };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    checkRateLimit(`github-connection:get:${userId}`, READ_RATE_LIMIT);
    const status = await getGithubConnection(userId, projectId);

    return NextResponse.json(status);
  },
);

export const POST = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    checkRateLimit(`github-connection:post:${userId}`, WRITE_RATE_LIMIT);
    const body = await request.json().catch(() => undefined);
    console.log(body)
    const input = validateConnectGithubRepo(body);
    const status = await connectGithubRepo(userId, projectId, input);

    return NextResponse.json(status, { status: 201 });
  },
);

export const DELETE = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    checkRateLimit(`github-connection:delete:${userId}`, WRITE_RATE_LIMIT);
    await deleteGithubConnection(userId, projectId);

    return new NextResponse(null, { status: 204 });
  },
);

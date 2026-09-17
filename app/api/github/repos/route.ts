import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { checkRateLimit } from "@/lib/rate-limit";
import { listGithubRepos } from "@/services/github.services";

const RATE_LIMIT = { windowMs: 60_000, maxRequests: 30 };

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  checkRateLimit(`github-repos:${userId}`, RATE_LIMIT);
  const result = await listGithubRepos(userId);

  return NextResponse.json(result, {
    headers: { "Cache-Control": "private, max-age=30" },
  });
});

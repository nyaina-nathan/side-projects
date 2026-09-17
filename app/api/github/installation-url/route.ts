import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { checkRateLimit } from "@/lib/rate-limit";
import { createGithubInstallUrl } from "@/services/github.services";

const RATE_LIMIT = { windowMs: 60_000, maxRequests: 10 };

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  checkRateLimit(`github-install-url:${userId}`, RATE_LIMIT);
  const result = await createGithubInstallUrl(userId);

  return NextResponse.json(result);
});

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { listGithubRepos } from "@/services/github.services";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const result = await listGithubRepos(userId);

  return NextResponse.json(result);
});

import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { createGithubInstallUrl } from "@/services/github.services";

export const POST = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const result = await createGithubInstallUrl(userId);

  return NextResponse.json(result);
});

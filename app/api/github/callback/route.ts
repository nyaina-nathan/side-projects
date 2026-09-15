import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { AppError } from "@/lib/errors";
import { buildGithubCallbackRedirectUrl } from "@/lib/github";
import { completeGithubInstallation } from "@/services/github.services";
import type { GithubCallbackErrorCode } from "@/types/github.types";
import { validateGithubCallbackQuery } from "@/validators/github.validators";

function callbackErrorCode(error: unknown): GithubCallbackErrorCode {
  if (error instanceof AppError) {
    switch (error.status) {
      case 422:
        return "missing_params";
      case 403:
      case 404:
        return "invalid_state";
      case 409:
        return "no_repos";
      case 502:
        return "github_auth_failed";
    }
  }

  return "unknown_error";
}

export async function GET(request: NextRequest) {
  try {
    const query = validateGithubCallbackQuery(request.nextUrl.searchParams);
    const tokenUserId = await getCurrentUserId(request);
    const { projectId } = await completeGithubInstallation(tokenUserId, query);

    return NextResponse.redirect(
      buildGithubCallbackRedirectUrl(projectId, { github: "connected" }),
      { status: 302 },
    );
  } catch (error) {
    return NextResponse.redirect(
      buildGithubCallbackRedirectUrl(null, {
        github: "error",
        error: callbackErrorCode(error),
      }),
      { status: 302 },
    );
  }
}

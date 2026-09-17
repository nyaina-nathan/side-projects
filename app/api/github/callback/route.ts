import { unstable_rethrow } from "next/navigation";
import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import {
  buildGithubCallbackRedirectUrl,
  toCallbackErrorCode,
} from "@/lib/github";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { completeGithubInstallation } from "@/services/github.services";
import { validateGithubCallbackQuery } from "@/validators/github.validators";

const RATE_LIMIT = { windowMs: 60_000, maxRequests: 20 };

export async function GET(request: NextRequest) {
  let errorCode: string | undefined;

  try {
    const query = validateGithubCallbackQuery(request.nextUrl.searchParams);

    if (query.setup_action === "cancel") {
      return NextResponse.redirect(
        buildGithubCallbackRedirectUrl("cancelled"),
        { status: 302 },
      );
    }

    checkRateLimit(`github-callback:${getClientIdentifier(request)}`, RATE_LIMIT);
    const tokenUserId = await getCurrentUserId(request);
    await completeGithubInstallation(tokenUserId, query);
  } catch (error) {
    unstable_rethrow(error);
    errorCode = toCallbackErrorCode(error);
  }

  return NextResponse.redirect(buildGithubCallbackRedirectUrl(errorCode), {
    status: 302,
  });
}

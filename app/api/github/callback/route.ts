import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { buildGithubCallbackRedirectUrl } from "@/lib/github";
import { completeGithubInstallation } from "@/services/github.services";
import { validateGithubCallbackQuery } from "@/validators/github.validators";

export async function GET(request: NextRequest) {
  try {
    const query = validateGithubCallbackQuery(request.nextUrl.searchParams);
    const tokenUserId = await getCurrentUserId(request);

    await completeGithubInstallation(tokenUserId, query);
  } catch (error) {
    console.error("GitHub callback failed:", error);
  }

  return NextResponse.redirect(buildGithubCallbackRedirectUrl(), {
    status: 302,
  });
}

import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/handler";
import { syncAllGithubConnections } from "@/services/github.services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function hasValidCronSecret(request: NextRequest, secret: string): boolean {
  const authorization = request.headers.get("authorization");

  if (!authorization) {
    return false;
  }

  const expected = createHash("sha256").update(`Bearer ${secret}`).digest();
  const provided = createHash("sha256").update(authorization).digest();

  return timingSafeEqual(expected, provided);
}

export const GET = withErrorHandling(async (request: NextRequest) => {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    console.error(
      "CRON_SECRET is not configured; refusing to run GitHub sync cron.",
    );
    return NextResponse.json(
      {
        error: {
          title: "Internal Server Error",
          status: 500,
          message: "Cron is not configured.",
          origin: "server",
        },
      },
      { status: 500 },
    );
  }

  if (!hasValidCronSecret(request, secret)) {
    return NextResponse.json(
      {
        error: {
          title: "Unauthorized",
          status: 401,
          message: "Invalid cron credentials.",
          origin: "auth",
        },
      },
      { status: 401 },
    );
  }

  const result = await syncAllGithubConnections();

  return NextResponse.json(result);
});

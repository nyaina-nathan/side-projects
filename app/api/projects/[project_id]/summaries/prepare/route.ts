import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { checkRateLimit } from "@/lib/rate-limit";
import { prepareSummaryContext } from "@/services/summary.services";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

const DAY_MS = 24 * 60 * 60 * 1000;

export const maxDuration = 60;

function dailyLimit(): number {
  const parsed = Number(process.env.SUMMARY_DAILY_LIMIT);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 10;
}

export const POST = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);

    checkRateLimit(`summary-prepare:${userId}:${projectId}`, {
      windowMs: DAY_MS,
      maxRequests: dailyLimit(),
    });

    const result = await prepareSummaryContext(userId, projectId);

    return NextResponse.json(result);
  },
);

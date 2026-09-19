import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { getLatestSummary } from "@/services/summary.services";
import { validateProjectId } from "@/validators/project.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const summary = await getLatestSummary(userId, projectId);

    if (!summary) {
      return new NextResponse(null, { status: 204 });
    }

    return NextResponse.json(summary);
  },
);

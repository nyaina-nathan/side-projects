import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { listSummaries } from "@/services/summary.services";
import { validateProjectId } from "@/validators/project.validators";
import { validateListSummaries } from "@/validators/summary.validators";

type RouteParams = { params: Promise<{ project_id: string }> };

export const GET = withErrorHandling(
  async (request: NextRequest, { params }: RouteParams) => {
    const userId = await getCurrentUserId(request);
    const projectId = validateProjectId((await params).project_id);
    const input = validateListSummaries(request.nextUrl.searchParams);
    const result = await listSummaries(userId, projectId, input);

    return NextResponse.json(result);
  },
);

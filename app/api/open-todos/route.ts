import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { getOpenTodosSummary } from "@/services/open-todo.services";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const summary = await getOpenTodosSummary(userId);

  return NextResponse.json(summary);
});

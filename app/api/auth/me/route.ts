import { type NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/current-user";
import { withErrorHandling } from "@/lib/handler";
import { getUserProfile, updateCurrentUser } from "@/services/auth.services";
import { validateUpdateCurrentUser } from "@/validators/auth.validators";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const user = await getUserProfile(userId);

  return NextResponse.json(user);
});

export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const userId = await getCurrentUserId(request);
  const body = await request.json().catch(() => undefined);
  const input = validateUpdateCurrentUser(body);
  const user = await updateCurrentUser(userId, input);

  return NextResponse.json(user);
});

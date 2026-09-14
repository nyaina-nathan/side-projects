import { type NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/handler";
import { getCurrentUser } from "@/services/auth.services";
import { validateAccessToken } from "@/validators/auth.validators";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const accessToken = validateAccessToken(
    request.cookies.get("access_token")?.value,
  );
  const user = await getCurrentUser(accessToken);

  return NextResponse.json(user);
});

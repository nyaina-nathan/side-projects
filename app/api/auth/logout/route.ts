import { type NextRequest, NextResponse } from "next/server";
import { clearAuthCookies } from "@/lib/auth-cookies";
import { withErrorHandling } from "@/lib/handler";
import { logout } from "@/services/auth.services";

export const POST = withErrorHandling(async (_request: NextRequest) => {
  const token = _request.cookies.get("refresh_token")?.value;

  if (token) {
    await logout(token);
  }

  const response = NextResponse.json({ ok: true });
  clearAuthCookies(response);

  return response;
});

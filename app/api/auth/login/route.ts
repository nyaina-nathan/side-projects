import { NextResponse } from "next/server";
import { setAuthCookies } from "@/lib/auth-cookies";
import { withErrorHandling } from "@/lib/handler";
import { login } from "@/services/auth.services";
import { validateLogin } from "@/validators/auth.validators";

export const POST = withErrorHandling(async (request: Request) => {
  const body = await request.json().catch(() => undefined);
  const input = validateLogin(body);
  const result = await login(input);

  const response = NextResponse.json(result, { status: 200 });
  setAuthCookies(response, result);

  return response;
});

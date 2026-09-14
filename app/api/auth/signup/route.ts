import { NextResponse } from "next/server";
import { setAuthCookies } from "@/lib/auth-cookies";
import { withErrorHandling } from "@/lib/handler";
import { signup } from "@/services/auth.services";
import { validateSignup } from "@/validators/auth.validators";

export const POST = withErrorHandling(async (request: Request) => {
  const body = await request.json().catch(() => undefined);
  const input = validateSignup(body);
  const result = await signup(input);

  const response = NextResponse.json(result, { status: 201 });
  setAuthCookies(response, result);

  return response;
});

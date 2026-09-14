import { NextResponse } from "next/server";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
} from "@/lib/auth";
import { withErrorHandling } from "@/lib/handler";
import { signup } from "@/services/auth.services";
import { validateSignup } from "@/validators/auth.validators";

export const POST = withErrorHandling(async (request: Request) => {
  const body = await request.json().catch(() => undefined);
  const input = validateSignup(body);
  const result = await signup(input);

  const response = NextResponse.json(result, { status: 201 });

  response.cookies.set("access_token", result.access_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });

  response.cookies.set("refresh_token", result.refresh_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  });

  return response;
});

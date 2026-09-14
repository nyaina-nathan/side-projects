import { type NextRequest, NextResponse } from "next/server";
import {
  clearAuthCookies,
  setAccessTokenCookie,
  setRefreshTokenCookie,
} from "@/lib/auth-cookies";
import { AppError } from "@/lib/errors";
import { errorResponse, withErrorHandling } from "@/lib/handler";
import { refresh } from "@/services/auth.services";
import { validateRefreshToken } from "@/validators/auth.validators";

export const POST = withErrorHandling(async (request: NextRequest) => {
  try {
    const token = validateRefreshToken(
      request.cookies.get("refresh_token")?.value,
    );
    const result = await refresh(token);

    const response = NextResponse.json(result, { status: 200 });
    setAccessTokenCookie(response, result.access_token);

    if (result.refresh_token) {
      setRefreshTokenCookie(response, result.refresh_token);
    }

    return response;
  } catch (error) {
    if (error instanceof AppError && error.status === 401) {
      const response = errorResponse(error);
      clearAuthCookies(response);
      return response;
    }

    throw error;
  }
});

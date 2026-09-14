import type { NextResponse } from "next/server";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
} from "@/lib/auth";
import type { TokenPair } from "@/types/auth.types";

const ACCESS_TOKEN_COOKIE = "access_token";
const REFRESH_TOKEN_COOKIE = "refresh_token";

export function setAccessTokenCookie(
  response: NextResponse,
  accessToken: string,
): void {
  response.cookies.set(ACCESS_TOKEN_COOKIE, accessToken, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });
}

export function setRefreshTokenCookie(
  response: NextResponse,
  refreshToken: string,
): void {
  response.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: REFRESH_TOKEN_TTL_SECONDS,
  });
}

export function setAuthCookies(
  response: NextResponse,
  { access_token, refresh_token }: TokenPair,
): void {
  setAccessTokenCookie(response, access_token);
  setRefreshTokenCookie(response, refresh_token);
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.delete({ name: ACCESS_TOKEN_COOKIE, path: "/" });
  response.cookies.delete({ name: REFRESH_TOKEN_COOKIE, path: "/api/auth" });
}

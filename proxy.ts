import { NextResponse, type NextRequest } from "next/server";
import { verifyAccessToken } from "@/lib/tokens";

const AUTH_ROUTES = new Set(["/login", "/register"]);
const PUBLIC_ROUTES = new Set([
  "/",
  "/dashboard.png",
  "/notes.png",
  "/summary.png",
  "/github.png",
]);
const ACCESS_TOKEN_COOKIE = "access_token";
const REFRESH_TOKEN_COOKIE = "refresh_token";
const REFRESH_ENDPOINT = "/api/auth/refresh";
const LOGIN_ROUTE = "/login";
const HOME_ROUTE = "/home";

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.has(pathname);
}

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.has(pathname);
}

function appendSetCookies(response: NextResponse, setCookies: string[]): void {
  for (const cookie of setCookies) {
    response.headers.append("set-cookie", cookie);
  }
}

function mergeCookies(request: NextRequest, setCookies: string[]): string {
  const cookies = new Map<string, string>();

  for (const { name, value } of request.cookies.getAll()) {
    cookies.set(name, value);
  }

  for (const cookie of setCookies) {
    const pair = cookie.split(";")[0];
    const separator = pair.indexOf("=");

    if (separator === -1) {
      continue;
    }

    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();

    if (value === "") {
      cookies.delete(name);
    } else {
      cookies.set(name, value);
    }
  }

  return Array.from(cookies, ([name, value]) => `${name}=${value}`).join("; ");
}

function continueWithCookies(
  request: NextRequest,
  setCookies: string[],
): NextResponse {
  const headers = new Headers(request.headers);
  headers.set("cookie", mergeCookies(request, setCookies));

  const response = NextResponse.next({ request: { headers } });
  appendSetCookies(response, setCookies);

  return response;
}

function redirectWithCookies(
  request: NextRequest,
  pathname: string,
  setCookies: string[] = [],
): NextResponse {
  const response = NextResponse.redirect(new URL(pathname, request.url));
  appendSetCookies(response, setCookies);

  return response;
}

async function refreshSession(
  request: NextRequest,
): Promise<Response | null> {
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!refreshToken) {
    return null;
  }

  return fetch(new URL(REFRESH_ENDPOINT, request.url), {
    method: "POST",
    headers: { cookie: request.headers.get("cookie") ?? "" },
  });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const authRoute = isAuthRoute(pathname);
  const publicRoute = isPublicRoute(pathname);

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const payload = accessToken ? await verifyAccessToken(accessToken) : null;

  if (publicRoute) {
    return payload
      ? redirectWithCookies(request, HOME_ROUTE)
      : NextResponse.next();
  }

  if (payload) {
    return authRoute
      ? redirectWithCookies(request, HOME_ROUTE)
      : NextResponse.next();
  }

  const refreshResponse = await refreshSession(request);

  if (!refreshResponse) {
    return authRoute
      ? NextResponse.next()
      : redirectWithCookies(request, LOGIN_ROUTE);
  }

  const setCookies = refreshResponse.headers.getSetCookie();

  if (!refreshResponse.ok) {
    if (authRoute) {
      const response = NextResponse.next();
      appendSetCookies(response, setCookies);
      return response;
    }

    return redirectWithCookies(request, LOGIN_ROUTE, setCookies);
  }

  return authRoute
    ? redirectWithCookies(request, HOME_ROUTE, setCookies)
    : continueWithCookies(request, setCookies);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
};

import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const verifyAccessTokenMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/tokens", () => ({
  verifyAccessToken: verifyAccessTokenMock,
}));

import { config, proxy } from "@/proxy";

const USER = { sub: "user-1", email: "dev@example.com" };

function request(path: string, cookie?: string): NextRequest {
  const headers = new Headers();

  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new NextRequest(`http://localhost${path}`, { headers });
}

function refreshResponse(status: number, setCookies: string[] = []): Response {
  const headers = new Headers();

  for (const cookie of setCookies) {
    headers.append("set-cookie", cookie);
  }

  return new Response(null, { status, headers });
}

function redirectPath(response: Response): string | null {
  const location = response.headers.get("location");
  return location ? new URL(location).pathname : null;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", vi.fn());
  verifyAccessTokenMock.mockResolvedValue(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("proxy", () => {
  it("allows authenticated users on protected routes", async () => {
    verifyAccessTokenMock.mockResolvedValue(USER);

    const response = await proxy(request("/home", "access_token=valid"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("location")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["/login", "/register"])(
    "redirects authenticated users away from %s",
    async (path) => {
      verifyAccessTokenMock.mockResolvedValue(USER);

      const response = await proxy(request(path, "access_token=valid"));

      expect(response.status).toBe(307);
      expect(redirectPath(response)).toBe("/home");
    },
  );

  it("redirects unauthenticated users to login on protected routes", async () => {
    const response = await proxy(request("/home"));

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/login");
  });

  it("allows unauthenticated users to access auth routes", async () => {
    const response = await proxy(request("/login"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("allows unauthenticated users to access the landing page", async () => {
    const response = await proxy(request("/"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("redirects authenticated users from the landing page to home", async () => {
    verifyAccessTokenMock.mockResolvedValue(USER);

    const response = await proxy(request("/", "access_token=valid"));

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/home");
  });

  it.each([
    "/dashboard.png",
    "/notes.png",
    "/summary.png",
    "/github.png",
  ])("allows unauthenticated users to access public image %s", async (path) => {
    const response = await proxy(request(path));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refreshes the session and forwards the new cookies upstream", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      refreshResponse(200, [
        "access_token=new-access; Path=/",
        "refresh_token=new-refresh; Path=/",
      ]),
    );

    const response = await proxy(
      request("/home", "refresh_token=old-refresh; theme=dark"),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      new URL("http://localhost/api/auth/refresh"),
      {
        method: "POST",
        headers: { cookie: "refresh_token=old-refresh; theme=dark" },
      },
    );
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      "access_token=new-access",
    );
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      "refresh_token=new-refresh",
    );
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      "theme=dark",
    );
    expect(response.headers.getSetCookie()).toEqual([
      "access_token=new-access; Path=/",
      "refresh_token=new-refresh; Path=/",
    ]);
  });

  it("redirects to home after refreshing on an auth route", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      refreshResponse(200, ["access_token=new-access; Path=/"]),
    );

    const response = await proxy(request("/register", "refresh_token=old"));

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/home");
    expect(response.headers.getSetCookie()).toEqual([
      "access_token=new-access; Path=/",
    ]);
  });

  it("redirects to login when refresh fails on a protected route", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      refreshResponse(401, [
        "access_token=; Path=/; Max-Age=0",
        "refresh_token=; Path=/; Max-Age=0",
      ]),
    );

    const response = await proxy(request("/home", "refresh_token=invalid"));

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/login");
    expect(response.headers.getSetCookie()).toEqual([
      "access_token=; Path=/; Max-Age=0",
      "refresh_token=; Path=/; Max-Age=0",
    ]);
  });

  it("keeps auth routes available when refresh fails", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      refreshResponse(401, ["refresh_token=; Path=/; Max-Age=0"]),
    );

    const response = await proxy(request("/login", "refresh_token=invalid"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.getSetCookie()).toEqual([
      "refresh_token=; Path=/; Max-Age=0",
    ]);
  });

  it("removes cleared cookies when forwarding a refreshed request", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      refreshResponse(200, [
        "access_token=new-access; Path=/",
        "stale=; Path=/; Max-Age=0",
      ]),
    );

    const response = await proxy(
      request("/home", "refresh_token=old; stale=old-value"),
    );
    const forwardedCookies = response.headers.get(
      "x-middleware-request-cookie",
    );

    expect(forwardedCookies).toContain("access_token=new-access");
    expect(forwardedCookies).toContain("refresh_token=old");
    expect(forwardedCookies).not.toContain("stale=");
  });
});

describe("proxy config", () => {
  it("matches page routes while excluding API and static routes", () => {
    expect(config.matcher).toEqual([
      "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
    ]);
  });
});

import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as refreshRoute } from "@/app/api/auth/refresh/route";
import { verifyAccessToken } from "@/lib/tokens";
import { prisma } from "@/lib/prisma";
import { proxy } from "@/proxy";
import { truncateAll } from "./db";
import { registerUser } from "./helpers";

function request(path: string, cookie?: string): NextRequest {
  const headers = new Headers();

  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new NextRequest(`http://localhost${path}`, { headers });
}

function redirectPath(response: Response): string | null {
  const location = response.headers.get("location");
  return location ? new URL(location).pathname : null;
}

async function expiredAccessToken(userId: string, email: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const secret = new TextEncoder().encode(process.env.JWT_SECRET);

  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt(now - 2_000)
    .setExpirationTime(now - 1_000)
    .sign(secret);
}

function stubRefreshEndpoint() {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      const refreshRequest = new NextRequest(new URL(String(input)), {
        method: init?.method ?? "POST",
        headers,
      });

      return refreshRoute(refreshRequest);
    },
  );

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(async () => {
  await truncateAll();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("proxy integration", () => {
  it("redirects an authenticated user away from login", async () => {
    const user = await registerUser();

    const response = await proxy(request("/login", user.accessCookie));

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/home");
  });

  it("allows an authenticated user to access protected routes", async () => {
    const user = await registerUser();

    const response = await proxy(request("/home", user.accessCookie));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects an unauthenticated user to login", async () => {
    const response = await proxy(request("/home"));

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/login");
  });

  it("allows an unauthenticated user to access login", async () => {
    const response = await proxy(request("/login"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("allows an unauthenticated user to access the landing page", async () => {
    const response = await proxy(request("/"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects an authenticated user from the landing page to home", async () => {
    const user = await registerUser();

    const response = await proxy(request("/", user.accessCookie));

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/home");
  });

  it.each([
    "/dashboard.png",
    "/notes.png",
    "/summary.png",
    "/github.png",
  ])("allows an unauthenticated user to access public image %s", async (path) => {
    const response = await proxy(request(path));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("refreshes an expired access token through the real refresh route", async () => {
    const user = await registerUser();
    const expiredToken = await expiredAccessToken(user.id, user.email);
    const fetchMock = stubRefreshEndpoint();

    const response = await proxy(
      request(
        "/home",
        `access_token=${expiredToken}; ${user.refreshCookie}`,
      ),
    );

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(fetchMock).toHaveBeenCalledWith(
      new URL("http://localhost/api/auth/refresh"),
      expect.objectContaining({
        method: "POST",
        headers: {
          cookie: `access_token=${expiredToken}; ${user.refreshCookie}`,
        },
      }),
    );

    const forwardedCookies = response.headers.get(
      "x-middleware-request-cookie",
    );
    const refreshedAccessToken = forwardedCookies
      ?.split("; ")
      .find((cookie) => cookie.startsWith("access_token="))
      ?.slice("access_token=".length);

    expect(refreshedAccessToken).toBeTruthy();
    await expect(verifyAccessToken(refreshedAccessToken ?? "")).resolves.toEqual(
      { sub: user.id, email: user.email },
    );
    expect(response.headers.getSetCookie()).toEqual(
      expect.arrayContaining([
        expect.stringContaining("access_token="),
      ]),
    );
  });

  it("redirects to login when the refresh token is revoked", async () => {
    const user = await registerUser();
    const expiredToken = await expiredAccessToken(user.id, user.email);
    await prisma.refresh_tokens.updateMany({
      where: { id_user: user.id },
      data: { status: "revoked" },
    });
    stubRefreshEndpoint();

    const response = await proxy(
      request(
        "/home",
        `access_token=${expiredToken}; ${user.refreshCookie}`,
      ),
    );

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/login");
    expect(response.headers.getSetCookie()).toEqual(
      expect.arrayContaining([
        expect.stringContaining("access_token="),
        expect.stringContaining("refresh_token="),
      ]),
    );
  });

  it("forwards a rotated refresh token after a refresh", async () => {
    const user = await registerUser();
    const expiredToken = await expiredAccessToken(user.id, user.email);
    await prisma.refresh_tokens.updateMany({
      where: { id_user: user.id },
      data: { validity_end: new Date(Date.now() + 60 * 60 * 1000) },
    });
    stubRefreshEndpoint();

    const response = await proxy(
      request(
        "/home",
        `access_token=${expiredToken}; ${user.refreshCookie}`,
      ),
    );

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.getSetCookie()).toEqual(
      expect.arrayContaining([
        expect.stringContaining("refresh_token="),
      ]),
    );

    const tokens = await prisma.refresh_tokens.findMany({
      where: { id_user: user.id },
    });
    expect(tokens).toHaveLength(2);
    expect(tokens.filter((token) => token.status === "revoked")).toHaveLength(1);
    expect(tokens.filter((token) => token.status === "active")).toHaveLength(1);
  });

  it("redirects to home after refreshing an auth route", async () => {
    const user = await registerUser();
    const expiredToken = await expiredAccessToken(user.id, user.email);
    stubRefreshEndpoint();

    const response = await proxy(
      request(
        "/register",
        `access_token=${expiredToken}; ${user.refreshCookie}`,
      ),
    );

    expect(response.status).toBe(307);
    expect(redirectPath(response)).toBe("/home");
    expect(response.headers.getSetCookie()).toEqual(
      expect.arrayContaining([
        expect.stringContaining("access_token="),
      ]),
    );
  });
});

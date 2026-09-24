import type { NextResponse } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logoutUser } from "@/app/api/auth/logout/route";
import { GET as me, PATCH as updateMe } from "@/app/api/auth/me/route";
import { POST as refresh } from "@/app/api/auth/refresh/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import { getRequest, jsonRequest, registerUser } from "./helpers";

const credentials = {
  email: "dev@example.com",
  password: "password123",
  full_name: "Ada Dev",
  username: "adadev",
  bio: "Building small things.",
  profile_picture_url: "https://example.com/avatars/ada.png",
};

function cookiesOf(response: Response): NextResponse {
  return response as NextResponse;
}

beforeEach(async () => {
  await truncateAll();
});

describe("POST /api/auth/signup", () => {
  it("creates the account, persists it and sets auth cookies", async () => {
    const response = await signup(
      jsonRequest("/api/auth/signup", { body: credentials }),
    );

    expect(response.status).toBe(201);

    const body = await response.json();
    expect(body).toMatchObject({
      user: {
        email: credentials.email,
        full_name: credentials.full_name,
        username: credentials.username,
        bio: credentials.bio,
        profile_picture_url: credentials.profile_picture_url,
      },
      access_token: expect.any(String),
      refresh_token: expect.any(String),
    });

    const user = await prisma.users.findUnique({
      where: { email: credentials.email },
    });
    expect(user).not.toBeNull();
    expect(user?.password_hash).not.toBe(credentials.password);
    expect(user?.bio).toBe(credentials.bio);
    expect(user?.profile_picture_url).toBe(credentials.profile_picture_url);

    const tokens = await prisma.refresh_tokens.findMany({
      where: { id_user: user?.id },
    });
    expect(tokens).toHaveLength(1);
    expect(tokens[0].status).toBe("active");

    const accessCookie = cookiesOf(response).cookies.get("access_token");
    expect(accessCookie?.value).toBe(body.access_token);
    expect(accessCookie?.httpOnly).toBe(true);
    expect(accessCookie?.secure).toBe(true);
    expect(accessCookie?.path).toBe("/");

    const refreshCookie = cookiesOf(response).cookies.get("refresh_token");
    expect(refreshCookie?.value).toBe(body.refresh_token);
    expect(refreshCookie?.path).toBe("/");
  });

  it("rejects a duplicate email with 409", async () => {
    await registerUser({ email: credentials.email });

    const response = await signup(
      jsonRequest("/api/auth/signup", { body: credentials }),
    );

    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error.message).toBe("Email already in use");
  });

  it("rejects a missing body with 422", async () => {
    const response = await signup(jsonRequest("/api/auth/signup"));

    expect(response.status).toBe(422);
  });

  it("rejects invalid input with 422", async () => {
    const response = await signup(
      jsonRequest("/api/auth/signup", {
        body: { email: "bad", password: "short" },
      }),
    );

    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.message).toContain("Invalid fields");
  });

  it("rejects unrecognized fields with 422", async () => {
    const response = await signup(
      jsonRequest("/api/auth/signup", {
        body: { ...credentials, extra: true },
      }),
    );

    expect(response.status).toBe(422);
    const body = await response.json();
    expect(body.error.message).toContain("Unrecognized fields: extra.");
  });
});

describe("POST /api/auth/login", () => {
  it("returns the user and sets cookies", async () => {
    const user = await registerUser({ email: credentials.email });

    const response = await login(
      jsonRequest("/api/auth/login", {
        body: { email: user.email, password: credentials.password },
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.user.id).toBe(user.id);
    expect(cookiesOf(response).cookies.get("access_token")?.value).toBe(
      body.access_token,
    );
  });

  it("rejects a wrong password with 401", async () => {
    const user = await registerUser({ email: credentials.email });

    const response = await login(
      jsonRequest("/api/auth/login", {
        body: { email: user.email, password: "wrong-password" },
      }),
    );

    expect(response.status).toBe(401);
  });

  it("rejects an unknown email with 401", async () => {
    const response = await login(
      jsonRequest("/api/auth/login", {
        body: { email: "nobody@example.com", password: credentials.password },
      }),
    );

    expect(response.status).toBe(401);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the authenticated user", async () => {
    const user = await registerUser();

    const response = await me(getRequest("/api/auth/me", user.accessCookie));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: user.id,
      email: user.email,
      full_name: "Ada Dev",
      username: "adadev",
      bio: null,
      profile_picture_url: null,
    });
  });

  it("returns the bio and profile picture when set", async () => {
    const user = await registerUser({
      bio: "Building small things.",
      profile_picture_url: "https://example.com/avatars/ada.png",
    });

    const response = await me(getRequest("/api/auth/me", user.accessCookie));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: user.id,
      bio: "Building small things.",
      profile_picture_url: "https://example.com/avatars/ada.png",
    });
  });

  it("rejects a request without a cookie with 401", async () => {
    const response = await me(getRequest("/api/auth/me"));

    expect(response.status).toBe(401);
  });

  it("rejects a tampered token with 401", async () => {
    const response = await me(
      getRequest("/api/auth/me", "access_token=not-a-jwt"),
    );

    expect(response.status).toBe(401);
  });
});

describe("PATCH /api/auth/me", () => {
  it("updates the provided fields and persists them", async () => {
    const user = await registerUser();

    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        cookie: user.accessCookie,
        body: {
          full_name: "Ada Lovelace",
          username: "ada",
          bio: "Building small things.",
          profile_picture_url: "https://example.com/avatars/ada.png",
        },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      id: user.id,
      full_name: "Ada Lovelace",
      username: "ada",
      bio: "Building small things.",
      profile_picture_url: "https://example.com/avatars/ada.png",
    });

    const row = await prisma.users.findUnique({ where: { id: user.id } });
    expect(row?.full_name).toBe("Ada Lovelace");
    expect(row?.username).toBe("ada");
    expect(row?.bio).toBe("Building small things.");
    expect(row?.profile_picture_url).toBe(
      "https://example.com/avatars/ada.png",
    );
  });

  it("leaves omitted fields unchanged", async () => {
    const user = await registerUser({
      bio: "keep me",
      profile_picture_url: "https://example.com/avatars/ada.png",
    });

    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { username: "newname" },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      username: "newname",
      bio: "keep me",
      profile_picture_url: "https://example.com/avatars/ada.png",
    });
  });

  it("clears bio with an empty string and stores it as-is", async () => {
    const user = await registerUser({ bio: "bye" });

    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { bio: "" },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ bio: "" });

    const row = await prisma.users.findUnique({ where: { id: user.id } });
    expect(row?.bio).toBe("");
  });

  it("clears bio with null and stores null", async () => {
    const user = await registerUser({ bio: "bye" });

    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { bio: null },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({ bio: null });

    const row = await prisma.users.findUnique({ where: { id: user.id } });
    expect(row?.bio).toBeNull();
  });

  it("rejects an empty full_name with 422", async () => {
    const user = await registerUser();

    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { full_name: "" },
      }),
    );

    expect(response.status).toBe(422);
  });

  it("rejects an empty body with 422", async () => {
    const user = await registerUser();

    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        cookie: user.accessCookie,
        body: {},
      }),
    );

    expect(response.status).toBe(422);
  });

  it("rejects a username already taken by another user with 409", async () => {
    await registerUser({ username: "taken" });
    const user = await registerUser({ username: "free" });

    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        cookie: user.accessCookie,
        body: { username: "Taken" },
      }),
    );

    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error.message).toBe("Username already taken");
  });

  it("rejects a request without a cookie with 401", async () => {
    const response = await updateMe(
      jsonRequest("/api/auth/me", {
        method: "PATCH",
        body: { bio: "x" },
      }),
    );

    expect(response.status).toBe(401);
  });
});

describe("POST /api/auth/refresh", () => {
  it("rejects a request without a cookie with 401 and clears cookies", async () => {
    const response = await refresh(jsonRequest("/api/auth/refresh"));

    expect(response.status).toBe(401);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("access_token=");
    expect(setCookie).toContain("refresh_token=");
  });

  it("issues only a new access token when the refresh token is not near expiry", async () => {
    const user = await registerUser();

    const response = await refresh(
      jsonRequest("/api/auth/refresh", { cookie: user.refreshCookie }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.access_token).toEqual(expect.any(String));
    expect(body.refresh_token).toBeUndefined();
    expect(cookiesOf(response).cookies.get("refresh_token")).toBeUndefined();

    const rows = await prisma.refresh_tokens.findMany({
      where: { id_user: user.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("active");
  });

  it("rotates the refresh token when it is within the threshold", async () => {
    const user = await registerUser();

    await prisma.refresh_tokens.updateMany({
      where: { id_user: user.id },
      data: { validity_end: new Date(Date.now() + 60 * 60 * 1000) },
    });

    const response = await refresh(
      jsonRequest("/api/auth/refresh", { cookie: user.refreshCookie }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.refresh_token).toEqual(expect.any(String));
    expect(body.refresh_token).not.toBe(user.refreshToken);
    expect(cookiesOf(response).cookies.get("refresh_token")?.value).toBe(
      body.refresh_token,
    );

    const rows = await prisma.refresh_tokens.findMany({
      where: { id_user: user.id },
    });
    expect(rows).toHaveLength(2);
    expect(rows.filter((row) => row.status === "revoked")).toHaveLength(1);
    expect(rows.filter((row) => row.status === "active")).toHaveLength(1);
  });

  it("rejects a revoked token with 401", async () => {
    const user = await registerUser();

    await prisma.refresh_tokens.updateMany({
      where: { id_user: user.id },
      data: { status: "revoked" },
    });

    const response = await refresh(
      jsonRequest("/api/auth/refresh", { cookie: user.refreshCookie }),
    );

    expect(response.status).toBe(401);
  });
});

describe("POST /api/auth/logout", () => {
  it("revokes the refresh token row and clears both cookies", async () => {
    const user = await registerUser();

    const response = await logoutUser(
      jsonRequest("/api/auth/logout", { cookie: user.refreshCookie }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });

    const cookies = cookiesOf(response);
    const accessCookie = cookies.cookies.get("access_token");
    const refreshCookie = cookies.cookies.get("refresh_token");
    expect(accessCookie?.value ?? "").toBe("");
    expect(accessCookie).toBeDefined();
    expect(refreshCookie?.value ?? "").toBe("");
    expect(refreshCookie).toBeDefined();

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");

    const row = await prisma.refresh_tokens.findUnique({
      where: { value: user.refreshToken },
    });
    expect(row?.status).toBe("revoked");

    const refreshResponse = await refresh(
      jsonRequest("/api/auth/refresh", { cookie: user.refreshCookie }),
    );
    expect(refreshResponse.status).toBe(401);
  });

  it("still returns 200 and clears cookies when the refresh token is missing", async () => {
    const response = await logoutUser(jsonRequest("/api/auth/logout"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });

    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("access_token=");
    expect(setCookie).toContain("refresh_token=");
  });

  it("still returns 200 with an unknown refresh token", async () => {
    const response = await logoutUser(
      jsonRequest("/api/auth/logout", {
        cookie: "refresh_token=unknown-token",
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });
});

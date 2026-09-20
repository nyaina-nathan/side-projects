import { NextRequest, NextResponse } from "next/server";
import { POST as signup } from "@/app/api/auth/signup/route";
import { prisma } from "@/lib/prisma";

type JsonRequestOptions = {
  method?: string;
  body?: unknown;
  cookie?: string;
};

export function jsonRequest(
  path: string,
  { method = "POST", body, cookie }: JsonRequestOptions = {},
): NextRequest {
  const headers = new Headers();

  if (body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new NextRequest(`http://localhost${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function getRequest(path: string, cookie?: string): NextRequest {
  const headers = new Headers();

  if (cookie) {
    headers.set("cookie", cookie);
  }

  return new NextRequest(`http://localhost${path}`, { headers });
}

export function getCookie(
  response: Response,
  name: string,
): string | undefined {
  return (response as NextResponse).cookies.get(name)?.value;
}

export type TestUser = {
  id: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  accessCookie: string;
  refreshCookie: string;
};

export async function registerUser(
  overrides: Partial<{
    email: string;
    password: string;
    full_name: string;
    username: string;
    bio: string | null;
    profile_picture_url: string | null;
  }> = {},
): Promise<TestUser> {
  const email = overrides.email ?? `user-${crypto.randomUUID()}@example.com`;

  const response = await signup(
    jsonRequest("/api/auth/signup", {
      body: {
        email,
        password: "password123",
        full_name: "Ada Dev",
        username: "adadev",
        ...overrides,
      },
    }),
  );

  const body = (await response.json()) as { user: { id: string } };
  const accessToken = getCookie(response, "access_token") ?? "";
  const refreshToken = getCookie(response, "refresh_token") ?? "";

  return {
    id: body.user.id,
    email,
    accessToken,
    refreshToken,
    accessCookie: `access_token=${accessToken}`,
    refreshCookie: `refresh_token=${refreshToken}`,
  };
}

export async function createGithubConnection(
  projectId: string,
  userId: string,
  overrides: Partial<{
    repo_owner: string;
    repo_name: string;
    default_branch: string;
    status: string;
    last_synced_sha: string | null;
    last_synced_at: Date | null;
  }> = {},
) {
  await prisma.users.update({
    where: { id: userId },
    data: {
      github_installation_id: "123456",
      github_connected_at: new Date(),
    },
  });

  return prisma.github_connections.create({
    data: {
      project_id: projectId,
      id_user: userId,
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      ...overrides,
    },
  });
}

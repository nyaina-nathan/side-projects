import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as syncCron } from "@/app/api/cron/github-sync/route";
import { POST as createProject } from "@/app/api/projects/route";
import { fetchCommits } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import {
  createGithubConnection,
  jsonRequest,
  registerUser,
  type TestUser,
} from "./helpers";

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();
  return { ...actual, fetchCommits: vi.fn() };
});

const mockFetchCommits = vi.mocked(fetchCommits);
const CRON_SECRET = "integration-test-cron-secret";

const commits = [
  {
    sha: "a".repeat(40),
    message: "newer",
    author: {
      name: "Ada",
      email: "ada@example.com",
      date: "2026-01-02T00:00:00.000Z",
    },
    author_username: "adadev",
    html_url: "https://github.com/adadev/myproject/commit/aaaa",
  },
  {
    sha: "b".repeat(40),
    message: "older",
    author: {
      name: "Ada",
      email: "ada@example.com",
      date: "2026-01-01T00:00:00.000Z",
    },
    author_username: "adadev",
    html_url: "https://github.com/adadev/myproject/commit/bbbb",
  },
];

function cronRequest(authorization?: string): NextRequest {
  const headers = new Headers();

  if (authorization) {
    headers.set("authorization", authorization);
  }

  return new NextRequest("http://localhost/api/cron/github-sync", { headers });
}

async function createProjectFor(user: TestUser, title = "My project") {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return (await response.json()) as { id: string };
}

beforeEach(async () => {
  await truncateAll();
  mockFetchCommits.mockReset();
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/cron/github-sync", () => {
  it("rejects missing and incorrect credentials without syncing", async () => {
    const missing = await syncCron(cronRequest());
    const wrong = await syncCron(cronRequest("Bearer wrong-secret"));

    expect(missing.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(mockFetchCommits).not.toHaveBeenCalled();
  });

  it("fails closed when CRON_SECRET is not configured", async () => {
    vi.stubEnv("CRON_SECRET", "");

    const response = await syncCron(cronRequest("Bearer anything"));

    expect(response.status).toBe(500);
    expect(mockFetchCommits).not.toHaveBeenCalled();
  });

  it("syncs active connections across users and skips inactive ones", async () => {
    const firstUser = await registerUser();
    const secondUser = await registerUser();
    const firstProject = await createProjectFor(firstUser);
    const secondProject = await createProjectFor(secondUser);
    const skippedProject = await createProjectFor(firstUser, "Skipped");
    await createGithubConnection(firstProject.id, firstUser.id);
    await createGithubConnection(secondProject.id, secondUser.id);
    await createGithubConnection(skippedProject.id, firstUser.id, {
      status: "error",
    });
    mockFetchCommits.mockResolvedValue({ commits });

    const response = await syncCron(cronRequest(`Bearer ${CRON_SECRET}`));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      total: 2,
      synced: 2,
      failed: 0,
    });
    expect(mockFetchCommits).toHaveBeenCalledTimes(2);

    for (const project of [firstProject, secondProject]) {
      const stored = await prisma.commits.findMany({
        where: { project_id: project.id },
      });
      const connection = await prisma.github_connections.findUnique({
        where: { project_id: project.id },
      });

      expect(stored).toHaveLength(2);
      expect(connection?.last_synced_sha).toBe(commits[0].sha);
      expect(connection?.last_synced_at).not.toBeNull();
    }

    await expect(
      prisma.commits.count({ where: { project_id: skippedProject.id } }),
    ).resolves.toBe(0);
  });

  it("continues syncing after an individual connection fails", async () => {
    const firstUser = await registerUser();
    const secondUser = await registerUser();
    const brokenProject = await createProjectFor(firstUser);
    const healthyProject = await createProjectFor(secondUser);
    await createGithubConnection(brokenProject.id, firstUser.id, {
      repo_name: "broken",
    });
    await createGithubConnection(healthyProject.id, secondUser.id, {
      repo_name: "healthy",
    });
    mockFetchCommits.mockImplementation((_installationId, _owner, repo) =>
      repo === "broken"
        ? Promise.reject(new Error("GitHub unavailable"))
        : Promise.resolve({ commits }),
    );

    const response = await syncCron(cronRequest(`Bearer ${CRON_SECRET}`));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      total: 2,
      synced: 1,
      failed: 1,
    });

    const brokenConnection = await prisma.github_connections.findUnique({
      where: { project_id: brokenProject.id },
    });
    const healthyConnection = await prisma.github_connections.findUnique({
      where: { project_id: healthyProject.id },
    });

    expect(brokenConnection?.status).toBe("active");
    expect(brokenConnection?.last_synced_at).toBeNull();
    expect(healthyConnection?.last_synced_sha).toBe(commits[0].sha);
    await expect(
      prisma.commits.count({ where: { project_id: healthyProject.id } }),
    ).resolves.toBe(2);
  });
});

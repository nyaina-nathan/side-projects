import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createProject } from "@/app/api/projects/route";
import { POST as syncConnection } from "@/app/api/projects/[project_id]/github-connection/sync/route";
import { fetchCommits } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import {
  createGithubConnection,
  getRequest,
  jsonRequest,
  registerUser,
  type TestUser,
} from "./helpers";

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();
  return { ...actual, fetchCommits: vi.fn() };
});

const mockFetchCommits = vi.mocked(fetchCommits);

const projectParams = (project_id: string) => ({
  params: Promise.resolve({ project_id }),
});

async function createProjectFor(user: TestUser, title = "My project") {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return (await response.json()) as { id: string };
}

const commits = [
  {
    sha: "a".repeat(40),
    message: "newer",
    author: { name: "Ada", email: "ada@example.com", date: "2026-01-02T00:00:00.000Z" },
    author_username: "adadev",
    html_url: "https://github.com/adadev/myproject/commit/aaaa",
  },
  {
    sha: "b".repeat(40),
    message: "older",
    author: { name: "Ada", email: "ada@example.com", date: "2026-01-01T00:00:00.000Z" },
    author_username: "adadev",
    html_url: "https://github.com/adadev/myproject/commit/bbbb",
  },
];

beforeEach(async () => {
  await truncateAll();
  mockFetchCommits.mockReset();
});

describe("POST /api/projects/{project_id}/github-connection/sync", () => {
  it("rejects without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const response = await syncConnection(
      getRequest(`/api/projects/${id}/github-connection/sync`),
      projectParams(id),
    );

    expect(response.status).toBe(401);
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await syncConnection(
      getRequest(`/api/projects/${unknown}/github-connection/sync`, owner.accessCookie),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await syncConnection(
      getRequest(
        `/api/projects/${project.id}/github-connection/sync`,
        intruder.accessCookie,
      ),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });

  it("returns 400 when there is no connection", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await syncConnection(
      getRequest(`/api/projects/${project.id}/github-connection/sync`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(400);
  });

  it("returns 400 when the connection is not active", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id, { status: "error" });

    const response = await syncConnection(
      getRequest(`/api/projects/${project.id}/github-connection/sync`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(400);
  });

  it("persists new commits and updates the connection metadata", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    mockFetchCommits.mockResolvedValue({ commits });

    const response = await syncConnection(
      getRequest(`/api/projects/${project.id}/github-connection/sync`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      new_commits: number;
      last_synced_sha: string;
      last_synced_at: string;
    };
    expect(body.new_commits).toBe(2);
    expect(body.last_synced_sha).toBe(commits[0].sha);
    expect(body.last_synced_at).toEqual(expect.any(String));

    const stored = await prisma.commits.findMany({
      where: { project_id: project.id },
    });
    expect(stored).toHaveLength(2);

    const connection = await prisma.github_connections.findUnique({
      where: { project_id: project.id },
    });
    expect(connection?.last_synced_sha).toBe(commits[0].sha);
    expect(connection?.last_synced_at).not.toBeNull();
  });

  it("replaces pre-existing commits with the refetched history", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await prisma.commits.create({
      data: {
        project_id: project.id,
        sha: "c".repeat(40),
        message: "stale commit",
        authored_at: new Date("2025-12-01T00:00:00.000Z"),
        url: "https://github.com/adadev/myproject/commit/cccc",
      },
    });
    mockFetchCommits.mockResolvedValue({ commits });

    const response = await syncConnection(
      getRequest(`/api/projects/${project.id}/github-connection/sync`, user.accessCookie),
      projectParams(project.id),
    );

    const body = (await response.json()) as { new_commits: number };
    expect(body.new_commits).toBe(2);

    const stored = await prisma.commits.findMany({
      where: { project_id: project.id },
    });
    expect(stored).toHaveLength(2);
    expect(stored.map((commit) => commit.sha).sort()).toEqual(
      [commits[0].sha, commits[1].sha].sort(),
    );
  });

  it("clears commits and updates metadata when nothing changed", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await prisma.commits.create({
      data: {
        project_id: project.id,
        sha: "c".repeat(40),
        message: "stale commit",
        authored_at: new Date("2025-12-01T00:00:00.000Z"),
        url: "https://github.com/adadev/myproject/commit/cccc",
      },
    });
    mockFetchCommits.mockResolvedValue({ commits: [] });

    const response = await syncConnection(
      getRequest(`/api/projects/${project.id}/github-connection/sync`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      new_commits: 0,
      last_synced_sha: null,
      last_synced_at: expect.any(String),
    });

    const stored = await prisma.commits.count({
      where: { project_id: project.id },
    });
    expect(stored).toBe(0);
  });

  it("flags the connection as errored on a GitHub auth failure", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    mockFetchCommits.mockRejectedValue(new Error("401 Bad credentials"));

    const response = await syncConnection(
      getRequest(`/api/projects/${project.id}/github-connection/sync`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(401);
    const connection = await prisma.github_connections.findUnique({
      where: { project_id: project.id },
    });
    expect(connection?.status).toBe("error");
  });

  it("returns 500 on a generic GitHub error", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    mockFetchCommits.mockRejectedValue(new Error("boom"));

    const response = await syncConnection(
      getRequest(`/api/projects/${project.id}/github-connection/sync`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(500);
  });
});

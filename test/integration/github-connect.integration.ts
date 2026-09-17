import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GET as getConnection,
  POST as connectRepo,
} from "@/app/api/projects/[project_id]/github-connection/route";
import { POST as createProject } from "@/app/api/projects/route";
import { fetchCommitsSince, listInstallationRepos } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import { getRequest, jsonRequest, registerUser, type TestUser } from "./helpers";

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();
  return { ...actual, listInstallationRepos: vi.fn(), fetchCommitsSince: vi.fn() };
});

const mockListRepos = vi.mocked(listInstallationRepos);
const mockFetchCommits = vi.mocked(fetchCommitsSince);

function reposResult(value: unknown) {
  return value as Awaited<ReturnType<typeof listInstallationRepos>>;
}

function commitsResult(value: unknown) {
  return value as Awaited<ReturnType<typeof fetchCommitsSince>>;
}

const repo = {
  id: 1,
  name: "myproject",
  full_name: "adadev/myproject",
  owner: { login: "adadev" },
  private: false,
  default_branch: "main",
  html_url: "https://github.com/adadev/myproject",
  description: "A project",
  updated_at: "2026-01-02T00:00:00.000Z",
};

const otherRepo = {
  id: 2,
  name: "otherrepo",
  full_name: "other/otherrepo",
  owner: { login: "other" },
  private: false,
  default_branch: "main",
  html_url: "https://github.com/other/otherrepo",
  description: null,
  updated_at: null,
};

const commits = [
  {
    sha: "a".repeat(40),
    message: "newer",
    author: { name: "Ada", email: "ada@example.com", date: "2026-01-02T00:00:00.000Z" },
    html_url: "https://github.com/adadev/myproject/commit/aaaa",
  },
  {
    sha: "b".repeat(40),
    message: "older",
    author: { name: "Ada", email: "ada@example.com", date: "2026-01-01T00:00:00.000Z" },
    html_url: "https://github.com/adadev/myproject/commit/bbbb",
  },
];

const otherCommit = {
  sha: "c".repeat(40),
  message: "on the other repo",
  author: { name: "Ada", email: "ada@example.com", date: "2026-01-03T00:00:00.000Z" },
  html_url: "https://github.com/other/otherrepo/commit/cccc",
};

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

async function setInstallation(user: TestUser) {
  await prisma.users.update({
    where: { id: user.id },
    data: {
      github_installation_id: "123456",
      github_connected_at: new Date(),
    },
  });
}

function connect(user: TestUser, projectId: string, repoFullName: string) {
  return connectRepo(
    jsonRequest(`/api/projects/${projectId}/github-connection`, {
      cookie: user.accessCookie,
      body: { repo_full_name: repoFullName },
    }),
    projectParams(projectId),
  );
}

beforeEach(async () => {
  await truncateAll();
  mockListRepos.mockReset();
  mockFetchCommits.mockReset();
});

describe("POST /api/projects/{project_id}/github-connection", () => {
  it("rejects without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const response = await connectRepo(
      jsonRequest(`/api/projects/${id}/github-connection`),
      projectParams(id),
    );

    expect(response.status).toBe(401);
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await connect(owner, unknown, "adadev/myproject");
    expect(missing.status).toBe(404);

    const forbidden = await connect(intruder, project.id, "adadev/myproject");
    expect(forbidden.status).toBe(403);
  });

  it("returns 400 when the user has no GitHub installation", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await connect(user, project.id, "adadev/myproject");

    expect(response.status).toBe(400);
  });

  it("returns 400 when the repository is not authorized", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await setInstallation(user);
    mockListRepos.mockResolvedValue(reposResult([]));

    const response = await connect(user, project.id, "adadev/myproject");

    expect(response.status).toBe(400);
  });

  it("creates the connection, syncs every commit, and returns the status", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await setInstallation(user);
    mockListRepos.mockResolvedValue(reposResult([repo]));
    mockFetchCommits.mockResolvedValue(commitsResult({ commits, reachedUntilSha: true }));

    const response = await connect(user, project.id, "adadev/myproject");

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      connected: true,
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      status: "active",
      last_synced_sha: commits[0].sha,
    });

    expect(mockFetchCommits).toHaveBeenCalledWith(
      123456,
      "adadev",
      "myproject",
      {},
    );

    const connection = await prisma.github_connections.findUnique({
      where: { project_id: project.id },
    });
    expect(connection).toMatchObject({
      id_user: user.id,
      repo_name: "myproject",
      status: "active",
      last_synced_sha: commits[0].sha,
    });

    const stored = await prisma.commits.findMany({
      where: { project_id: project.id },
    });
    expect(stored.map((commit) => commit.sha).sort()).toEqual(
      [commits[0].sha, commits[1].sha].sort(),
    );

    const status = await getConnection(
      getRequest(`/api/projects/${project.id}/github-connection`, user.accessCookie),
      projectParams(project.id),
    );
    await expect(status.json()).resolves.toMatchObject({
      connected: true,
      repo_name: "myproject",
    });
  });

  it("clears previously synced commits when switching repositories", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await setInstallation(user);
    mockListRepos.mockResolvedValue(reposResult([repo, otherRepo]));

    mockFetchCommits.mockResolvedValueOnce(commitsResult({ commits, reachedUntilSha: true }));
    await connect(user, project.id, "adadev/myproject");

    mockFetchCommits.mockResolvedValueOnce(commitsResult({ commits: [otherCommit], reachedUntilSha: true }));
    const response = await connect(user, project.id, "other/otherrepo");

    expect(response.status).toBe(201);
    expect(mockFetchCommits).toHaveBeenNthCalledWith(
      2,
      123456,
      "other",
      "otherrepo",
      {},
    );

    const stored = await prisma.commits.findMany({
      where: { project_id: project.id },
    });
    expect(stored.map((commit) => commit.sha)).toEqual([otherCommit.sha]);

    const connection = await prisma.github_connections.findUnique({
      where: { project_id: project.id },
    });
    expect(connection).toMatchObject({
      repo_owner: "other",
      repo_name: "otherrepo",
      last_synced_sha: otherCommit.sha,
    });
  });
});

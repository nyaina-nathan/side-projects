import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findUnique: vi.fn(),
  },
  github_connections: {
    findUnique: vi.fn(),
    deleteMany: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
  },
  commits: {
    findMany: vi.fn(),
    createMany: vi.fn(),
  },
}));

const githubMock = vi.hoisted(() => ({
  generateSignedState: vi.fn(),
  buildGithubInstallUrl: vi.fn(),
  verifySignedState: vi.fn(),
  listInstallationRepos: vi.fn(),
  fetchCommitsSince: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/github", () => githubMock);

import {
  completeGithubInstallation,
  createGithubInstallUrl,
  deleteGithubConnection,
  getGithubConnection,
  listGithubCommits,
  syncGithubConnection,
} from "@/services/github.services";
import {
  validateGithubCallbackQuery,
  validateListCommits,
} from "@/validators/github.validators";

const USER_ID = "user-1";
const PROJECT_ID = "project-1";

const projectRow = {
  id: PROJECT_ID,
  user_id: USER_ID,
  title: "My project",
  description: null,
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-01T00:00:00.000Z"),
};

const connectionRow = {
  id: "conn-1",
  project_id: PROJECT_ID,
  installation_id: "123456",
  repo_owner: "adadev",
  repo_name: "myproject",
  default_branch: "main",
  status: "active",
  last_synced_sha: null,
  last_synced_at: null,
  connected_at: new Date("2026-01-01T00:00:00.000Z"),
};

const commitRow = {
  id: "commit-1",
  project_id: PROJECT_ID,
  sha: "a".repeat(40),
  message: "Fix webhook retry",
  author_name: "Ada Dev",
  author_username: "adadev",
  authored_at: new Date("2026-01-02T00:00:00.000Z"),
  url: "https://github.com/adadev/myproject/commit/aaaa",
  additions: 42,
  deletions: 7,
  created_at: new Date("2026-01-02T01:00:00.000Z"),
};

const repo = {
  owner: { login: "adadev" },
  name: "myproject",
  default_branch: "main",
};

function getError(fn: () => unknown): AppError {
  try {
    fn();
  } catch (error) {
    return error as AppError;
  }

  throw new Error("Expected function to throw");
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("getGithubConnection", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(getGithubConnection(USER_ID, PROJECT_ID)).rejects.toMatchObject(
      { status: 404, message: "Project not found" },
    );
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(getGithubConnection(USER_ID, PROJECT_ID)).rejects.toMatchObject(
      { status: 403 },
    );
  });

  it("returns connected: false when there is no connection", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(null);

    await expect(getGithubConnection(USER_ID, PROJECT_ID)).resolves.toEqual({
      connected: false,
    });
  });

  it("maps the connection with ISO timestamps", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue({
      ...connectionRow,
      last_synced_sha: "abc123",
      last_synced_at: new Date("2026-01-03T00:00:00.000Z"),
    });

    await expect(getGithubConnection(USER_ID, PROJECT_ID)).resolves.toEqual({
      connected: true,
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      status: "active",
      last_synced_sha: "abc123",
      last_synced_at: "2026-01-03T00:00:00.000Z",
      connected_at: "2026-01-01T00:00:00.000Z",
    });
  });
});

describe("deleteGithubConnection", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      deleteGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      deleteGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("deletes the connection for the owned project", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.deleteMany.mockResolvedValue({ count: 1 });

    await deleteGithubConnection(USER_ID, PROJECT_ID);

    expect(prismaMock.github_connections.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
  });
});

describe("createGithubInstallUrl", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      createGithubInstallUrl(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("signs the state and builds the install url", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    githubMock.generateSignedState.mockResolvedValue("signed-state");
    githubMock.buildGithubInstallUrl.mockReturnValue(
      "https://github.com/apps/app/installations/new?state=signed-state",
    );

    await expect(
      createGithubInstallUrl(USER_ID, PROJECT_ID),
    ).resolves.toEqual({
      install_url:
        "https://github.com/apps/app/installations/new?state=signed-state",
    });

    expect(githubMock.generateSignedState).toHaveBeenCalledWith({
      projectId: PROJECT_ID,
      userId: USER_ID,
    });
    expect(githubMock.buildGithubInstallUrl).toHaveBeenCalledWith(
      "signed-state",
    );
  });
});

describe("completeGithubInstallation", () => {
  const input = { installation_id: 123456, state: "state-token" };

  it("throws 403 when the state token is invalid", async () => {
    githubMock.verifySignedState.mockRejectedValue(new Error("bad"));

    await expect(
      completeGithubInstallation(USER_ID, input),
    ).rejects.toMatchObject({
      status: 403,
      message: "Invalid or expired state token",
    });
  });

  it("throws 403 when the state user differs from the token user", async () => {
    githubMock.verifySignedState.mockResolvedValue({
      projectId: PROJECT_ID,
      userId: "someone-else",
    });

    await expect(
      completeGithubInstallation(USER_ID, input),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("throws 404 when the project does not exist", async () => {
    githubMock.verifySignedState.mockResolvedValue({
      projectId: PROJECT_ID,
      userId: USER_ID,
    });
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      completeGithubInstallation(USER_ID, input),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 502 when GitHub authentication fails", async () => {
    githubMock.verifySignedState.mockResolvedValue({
      projectId: PROJECT_ID,
      userId: USER_ID,
    });
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    githubMock.listInstallationRepos.mockRejectedValue(new Error("nope"));

    await expect(
      completeGithubInstallation(USER_ID, input),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("throws 409 when no repositories are authorized", async () => {
    githubMock.verifySignedState.mockResolvedValue({
      projectId: PROJECT_ID,
      userId: USER_ID,
    });
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    githubMock.listInstallationRepos.mockResolvedValue([]);

    await expect(
      completeGithubInstallation(USER_ID, input),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("upserts the connection and returns the project id", async () => {
    githubMock.verifySignedState.mockResolvedValue({
      projectId: PROJECT_ID,
      userId: USER_ID,
    });
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    githubMock.listInstallationRepos.mockResolvedValue([repo]);
    prismaMock.github_connections.upsert.mockResolvedValue(connectionRow);

    await expect(completeGithubInstallation(USER_ID, input)).resolves.toEqual({
      projectId: PROJECT_ID,
    });

    expect(prismaMock.github_connections.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { project_id: PROJECT_ID },
        create: expect.objectContaining({
          project_id: PROJECT_ID,
          connected_by_user_id: USER_ID,
          installation_id: "123456",
          repo_owner: "adadev",
          repo_name: "myproject",
          default_branch: "main",
          status: "active",
        }),
      }),
    );
  });
});

describe("syncGithubConnection", () => {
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

  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("throws 409 when there is no connection", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(null);

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("throws 409 when the connection is not active", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue({
      ...connectionRow,
      status: "error",
    });

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({
      status: 409,
      message: "GitHub connection is error. Please reconnect.",
    });
  });

  it("returns zeros and writes nothing when there are no commits", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    githubMock.fetchCommitsSince.mockResolvedValue([]);

    await expect(syncGithubConnection(USER_ID, PROJECT_ID)).resolves.toEqual({
      new_commits: 0,
      last_synced_sha: null,
      last_synced_at: null,
    });

    expect(prismaMock.commits.createMany).not.toHaveBeenCalled();
    expect(prismaMock.github_connections.update).not.toHaveBeenCalled();
  });

  it("persists commits and updates the sync metadata", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    githubMock.fetchCommitsSince.mockResolvedValue(commits);
    prismaMock.commits.createMany.mockResolvedValue({ count: 2 });
    prismaMock.github_connections.update.mockResolvedValue(connectionRow);

    const result = await syncGithubConnection(USER_ID, PROJECT_ID);

    expect(prismaMock.commits.createMany).toHaveBeenCalledWith({
      data: [
        {
          project_id: PROJECT_ID,
          sha: commits[0].sha,
          message: "newer",
          author_name: "Ada",
          authored_at: new Date("2026-01-02T00:00:00.000Z"),
          url: "https://github.com/adadev/myproject/commit/aaaa",
        },
        {
          project_id: PROJECT_ID,
          sha: commits[1].sha,
          message: "older",
          author_name: "Ada",
          authored_at: new Date("2026-01-01T00:00:00.000Z"),
          url: "https://github.com/adadev/myproject/commit/bbbb",
        },
      ],
      skipDuplicates: true,
    });
    expect(prismaMock.github_connections.update).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      data: {
        last_synced_sha: commits[0].sha,
        last_synced_at: expect.any(Date),
        status: "active",
      },
    });
    expect(result.new_commits).toBe(2);
    expect(result.last_synced_sha).toBe(commits[0].sha);
    expect(result.last_synced_at).toEqual(expect.any(String));
  });

  it("reports only the newly inserted commits when duplicates are skipped", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    githubMock.fetchCommitsSince.mockResolvedValue(commits);
    prismaMock.commits.createMany.mockResolvedValue({ count: 1 });
    prismaMock.github_connections.update.mockResolvedValue(connectionRow);

    const result = await syncGithubConnection(USER_ID, PROJECT_ID);

    expect(result.new_commits).toBe(1);
  });

  it("flags the connection as errored on a GitHub auth failure", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    githubMock.fetchCommitsSince.mockRejectedValue(
      new Error("401 Bad credentials"),
    );
    prismaMock.github_connections.update.mockResolvedValue(connectionRow);

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 401 });

    expect(prismaMock.github_connections.update).toHaveBeenCalledWith({
      where: { id: connectionRow.id },
      data: { status: "error" },
    });
  });

  it("returns 500 on a generic GitHub error without touching the connection", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    githubMock.fetchCommitsSince.mockRejectedValue(new Error("boom"));

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 500 });

    expect(prismaMock.github_connections.update).not.toHaveBeenCalled();
  });
});

describe("listGithubCommits", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      listGithubCommits(USER_ID, PROJECT_ID, { limit: 20 }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      listGithubCommits(USER_ID, PROJECT_ID, { limit: 20 }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("throws 409 when there is no connection", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(null);

    await expect(
      listGithubCommits(USER_ID, PROJECT_ID, { limit: 20 }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("returns mapped commits newest first honoring the limit", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue({ id: "conn-1" });
    prismaMock.commits.findMany.mockResolvedValue([commitRow]);

    const result = await listGithubCommits(USER_ID, PROJECT_ID, { limit: 5 });

    expect(prismaMock.commits.findMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      orderBy: { authored_at: "desc" },
      take: 5,
    });
    expect(result).toEqual({
      commits: [
        {
          id: "commit-1",
          sha: "a".repeat(40),
          message: "Fix webhook retry",
          author_name: "Ada Dev",
          author_username: "adadev",
          authored_at: "2026-01-02T00:00:00.000Z",
          url: "https://github.com/adadev/myproject/commit/aaaa",
          additions: 42,
          deletions: 7,
          created_at: "2026-01-02T01:00:00.000Z",
        },
      ],
    });
  });
});

describe("validateGithubCallbackQuery", () => {
  it("coerces the installation id and keeps the state", () => {
    expect(
      validateGithubCallbackQuery(
        new URLSearchParams("installation_id=42&state=abc"),
      ),
    ).toEqual({ installation_id: 42, state: "abc" });
  });

  it("throws 422 for a missing state", () => {
    expect(
      getError(() =>
        validateGithubCallbackQuery(new URLSearchParams("installation_id=42")),
      ).status,
    ).toBe(422);
  });

  it("throws 422 for a non-numeric installation id", () => {
    expect(
      getError(() =>
        validateGithubCallbackQuery(
          new URLSearchParams("installation_id=abc&state=x"),
        ),
      ).status,
    ).toBe(422);
  });
});

describe("validateListCommits", () => {
  it("applies the default limit", () => {
    expect(validateListCommits(new URLSearchParams())).toEqual({ limit: 20 });
  });

  it("parses a valid limit", () => {
    expect(validateListCommits(new URLSearchParams("limit=5"))).toEqual({
      limit: 5,
    });
  });

  it("falls back to the default for invalid limits", () => {
    expect(validateListCommits(new URLSearchParams("limit=999"))).toEqual({
      limit: 20,
    });
    expect(validateListCommits(new URLSearchParams("limit=abc"))).toEqual({
      limit: 20,
    });
    expect(validateListCommits(new URLSearchParams("limit=0"))).toEqual({
      limit: 20,
    });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findUnique: vi.fn(),
  },
  github_connections: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    deleteMany: vi.fn(),
    update: vi.fn(),
    upsert: vi.fn(),
  },
  commits: {
    findMany: vi.fn(),
    count: vi.fn(),
    createMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  users: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  $transaction: vi.fn(),
}));

const githubMock = vi.hoisted(() => ({
  generateSignedState: vi.fn(),
  buildGithubInstallUrl: vi.fn(),
  verifySignedState: vi.fn(),
  listInstallationRepos: vi.fn(),
  fetchCommits: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/github", () => githubMock);

import {
  completeGithubInstallation,
  connectGithubRepo,
  createGithubInstallUrl,
  deleteGithubConnection,
  getGithubConnection,
  listGithubCommits,
  listGithubRepos,
  syncAllGithubConnections,
  syncGithubConnection,
} from "@/services/github.services";
import {
  validateConnectGithubRepo,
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
  id_user: USER_ID,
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
  created_at: new Date("2026-01-02T01:00:00.000Z"),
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

  it("deletes the connection and its commits for the owned project", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.deleteMany.mockResolvedValue({ count: 1 });
    prismaMock.commits.deleteMany.mockResolvedValue({ count: 3 });
    prismaMock.$transaction.mockResolvedValue([]);

    await deleteGithubConnection(USER_ID, PROJECT_ID);

    expect(prismaMock.commits.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
    expect(prismaMock.github_connections.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
  });
});

describe("createGithubInstallUrl", () => {
  it("signs the state and builds the install url", async () => {
    githubMock.generateSignedState.mockResolvedValue("signed-state");
    githubMock.buildGithubInstallUrl.mockReturnValue(
      "https://github.com/apps/app/installations/new?state=signed-state",
    );

    await expect(createGithubInstallUrl(USER_ID)).resolves.toEqual({
      install_url:
        "https://github.com/apps/app/installations/new?state=signed-state",
    });

    expect(githubMock.generateSignedState).toHaveBeenCalledWith({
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
      userId: "someone-else",
    });

    await expect(
      completeGithubInstallation(USER_ID, input),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("throws 502 and stores nothing when the installation is not accessible", async () => {
    githubMock.verifySignedState.mockResolvedValue({
      userId: USER_ID,
    });
    githubMock.listInstallationRepos.mockRejectedValue(new Error("not found"));

    await expect(
      completeGithubInstallation(USER_ID, input),
    ).rejects.toMatchObject({ status: 502 });

    expect(prismaMock.users.update).not.toHaveBeenCalled();
  });

  it("verifies the installation and stores it on the user", async () => {
    githubMock.verifySignedState.mockResolvedValue({
      userId: USER_ID,
    });
    githubMock.listInstallationRepos.mockResolvedValue([]);
    prismaMock.users.update.mockResolvedValue({ id: USER_ID });

    await expect(completeGithubInstallation(USER_ID, input)).resolves.toBeUndefined();

    expect(githubMock.listInstallationRepos).toHaveBeenCalledWith(123456);
    expect(prismaMock.users.update).toHaveBeenCalledWith({
      where: { id: USER_ID },
      data: {
        github_installation_id: "123456",
        github_connected_at: expect.any(Date),
      },
    });
  });
});

describe("listGithubRepos", () => {
  const repos = [
    {
      id: 1,
      name: "myproject",
      full_name: "adadev/myproject",
      owner: { login: "adadev" },
      private: false,
      default_branch: "main",
      html_url: "https://github.com/adadev/myproject",
      description: "A project",
      updated_at: "2026-01-02T00:00:00.000Z",
    },
  ];

  it("throws 400 when the user has no GitHub installation", async () => {
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: null,
    });

    await expect(listGithubRepos(USER_ID)).rejects.toMatchObject({
      status: 400,
    });
  });

  it("maps the installation repositories", async () => {
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.listInstallationRepos.mockResolvedValue(repos);

    await expect(listGithubRepos(USER_ID)).resolves.toEqual({
      repos: [
        {
          id: 1,
          name: "myproject",
          full_name: "adadev/myproject",
          owner: "adadev",
          private: false,
          default_branch: "main",
          html_url: "https://github.com/adadev/myproject",
          description: "A project",
          updated_at: "2026-01-02T00:00:00.000Z",
        },
      ],
    });

    expect(githubMock.listInstallationRepos).toHaveBeenCalledWith(123456);
  });

  it("throws 502 when GitHub authentication fails", async () => {
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.listInstallationRepos.mockRejectedValue(new Error("nope"));

    await expect(listGithubRepos(USER_ID)).rejects.toMatchObject({
      status: 502,
    });
  });
});

describe("connectGithubRepo", () => {
  const input = { repo_full_name: "adadev/myproject" };
  const repos = [
    {
      id: 1,
      name: "myproject",
      full_name: "adadev/myproject",
      owner: { login: "adadev" },
      private: false,
      default_branch: "main",
      html_url: "https://github.com/adadev/myproject",
      description: null,
      updated_at: null,
    },
  ];

  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      connectGithubRepo(USER_ID, PROJECT_ID, input),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      connectGithubRepo(USER_ID, PROJECT_ID, input),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("throws 400 when the user has no GitHub installation", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: null,
    });

    await expect(
      connectGithubRepo(USER_ID, PROJECT_ID, input),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("throws 502 when GitHub authentication fails", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.listInstallationRepos.mockRejectedValue(new Error("nope"));

    await expect(
      connectGithubRepo(USER_ID, PROJECT_ID, input),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("throws 400 when the repository is not authorized", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.listInstallationRepos.mockResolvedValue([
      { ...repos[0], full_name: "other/repo" },
    ]);

    await expect(
      connectGithubRepo(USER_ID, PROJECT_ID, input),
    ).rejects.toMatchObject({ status: 400 });
  });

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

  function mockConnectDeps(existing: unknown = null) {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.listInstallationRepos.mockResolvedValue(repos);
    prismaMock.github_connections.findUnique.mockResolvedValue(existing);
    prismaMock.github_connections.upsert.mockResolvedValue(connectionRow);
    githubMock.fetchCommits.mockResolvedValue({ commits });
    prismaMock.commits.createMany.mockResolvedValue({ count: 2 });
    prismaMock.github_connections.update.mockResolvedValue(connectionRow);
  }

  it("upserts the connection, runs a full sync, and returns the status", async () => {
    mockConnectDeps();

    await expect(
      connectGithubRepo(USER_ID, PROJECT_ID, input),
    ).resolves.toMatchObject({
      connected: true,
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      status: "active",
      last_synced_sha: commits[0].sha,
    });

    expect(githubMock.listInstallationRepos).toHaveBeenCalledWith(123456);
    expect(githubMock.fetchCommits).toHaveBeenCalledWith(
      123456,
      "adadev",
      "myproject",
    );

    expect(prismaMock.commits.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
    expect(prismaMock.commits.createMany).toHaveBeenCalledWith({
      data: [
        {
          project_id: PROJECT_ID,
          sha: commits[0].sha,
          message: "newer",
          author_name: "Ada",
          author_username: "adadev",
          authored_at: new Date("2026-01-02T00:00:00.000Z"),
          url: "https://github.com/adadev/myproject/commit/aaaa",
        },
        {
          project_id: PROJECT_ID,
          sha: commits[1].sha,
          message: "older",
          author_name: "Ada",
          author_username: "adadev",
          authored_at: new Date("2026-01-01T00:00:00.000Z"),
          url: "https://github.com/adadev/myproject/commit/bbbb",
        },
      ],
      skipDuplicates: true,
    });
    expect(prismaMock.github_connections.upsert).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      create: {
        project_id: PROJECT_ID,
        id_user: USER_ID,
        repo_owner: "adadev",
        repo_name: "myproject",
        default_branch: "main",
        status: "active",
      },
      update: expect.objectContaining({
        id_user: USER_ID,
        repo_owner: "adadev",
        repo_name: "myproject",
        default_branch: "main",
        status: "active",
      }),
    });
  });

  it("clears existing commits when switching repositories", async () => {
    mockConnectDeps({
      ...connectionRow,
      repo_owner: "other",
      repo_name: "oldrepo",
    });

    await connectGithubRepo(USER_ID, PROJECT_ID, input);

    expect(prismaMock.commits.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
  });

  it("skips the sync when reconnecting an already-synced repository", async () => {
    mockConnectDeps(connectionRow);
    prismaMock.github_connections.upsert.mockResolvedValue({
      ...connectionRow,
      last_synced_sha: commits[0].sha,
    });

    await connectGithubRepo(USER_ID, PROJECT_ID, input);

    expect(prismaMock.commits.deleteMany).not.toHaveBeenCalled();
    expect(githubMock.fetchCommits).not.toHaveBeenCalled();
  });
});

describe("syncGithubConnection", () => {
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

  it("throws 400 when there is no connection", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(null);

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("throws 400 when the connection is not active", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue({
      ...connectionRow,
      status: "error",
    });

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({
      status: 400,
      message: "GitHub connection is error. Please reconnect.",
    });
  });

  it("throws 400 when the user has no GitHub installation", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: null,
    });

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("clears existing commits and updates metadata when the repo has no commits", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.fetchCommits.mockResolvedValue({ commits: [] });

    await expect(syncGithubConnection(USER_ID, PROJECT_ID)).resolves.toEqual({
      new_commits: 0,
      last_synced_sha: null,
      last_synced_at: expect.any(String),
    });

    expect(prismaMock.commits.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
    expect(prismaMock.commits.createMany).not.toHaveBeenCalled();
    expect(prismaMock.github_connections.update).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      data: {
        last_synced_sha: null,
        last_synced_at: expect.any(Date),
        status: "active",
      },
    });
  });

  it("replaces existing commits with a full refetch and updates the sync metadata", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.fetchCommits.mockResolvedValue({ commits });
    prismaMock.commits.createMany.mockResolvedValue({ count: 2 });
    prismaMock.github_connections.update.mockResolvedValue(connectionRow);

    const result = await syncGithubConnection(USER_ID, PROJECT_ID);

    expect(githubMock.fetchCommits).toHaveBeenCalledWith(
      123456,
      "adadev",
      "myproject",
    );

    expect(prismaMock.commits.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
    expect(prismaMock.commits.createMany).toHaveBeenCalledWith({
      data: [
        {
          project_id: PROJECT_ID,
          sha: commits[0].sha,
          message: "newer",
          author_name: "Ada",
          author_username: "adadev",
          authored_at: new Date("2026-01-02T00:00:00.000Z"),
          url: "https://github.com/adadev/myproject/commit/aaaa",
        },
        {
          project_id: PROJECT_ID,
          sha: commits[1].sha,
          message: "older",
          author_name: "Ada",
          author_username: "adadev",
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

  it("ignores the last synced sha/timestamp and refetches everything", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue({
      ...connectionRow,
      last_synced_sha: "abc123",
      last_synced_at: new Date("2026-01-03T00:00:00.000Z"),
    });
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.fetchCommits.mockResolvedValue({ commits });
    prismaMock.commits.createMany.mockResolvedValue({ count: 2 });
    prismaMock.github_connections.update.mockResolvedValue(connectionRow);

    const result = await syncGithubConnection(USER_ID, PROJECT_ID);

    expect(githubMock.fetchCommits).toHaveBeenCalledWith(
      123456,
      "adadev",
      "myproject",
    );
    expect(prismaMock.commits.deleteMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
    });
    expect(result.new_commits).toBe(2);
  });

  it("flags the connection as errored on a GitHub auth failure", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(connectionRow);
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.fetchCommits.mockRejectedValue(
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
    prismaMock.users.findUnique.mockResolvedValue({
      github_installation_id: "123456",
    });
    githubMock.fetchCommits.mockRejectedValue(new Error("boom"));

    await expect(
      syncGithubConnection(USER_ID, PROJECT_ID),
    ).rejects.toMatchObject({ status: 500 });

    expect(prismaMock.github_connections.update).not.toHaveBeenCalled();
  });
});

describe("syncAllGithubConnections", () => {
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
  ];

  function cronConnection(
    projectId: string,
    installationId: string | null,
  ) {
    return {
      ...connectionRow,
      id: `conn-${projectId}`,
      project_id: projectId,
      users_github_connections_id_userTousers: {
        github_installation_id: installationId,
      },
    };
  }

  it("syncs every active connection across users", async () => {
    prismaMock.github_connections.findMany.mockResolvedValue([
      cronConnection("project-1", "123456"),
      cronConnection("project-2", "654321"),
    ]);
    githubMock.fetchCommits.mockResolvedValue({ commits });

    await expect(syncAllGithubConnections()).resolves.toEqual({
      total: 2,
      synced: 2,
      failed: 0,
    });

    expect(prismaMock.github_connections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: "active" } }),
    );
    expect(githubMock.fetchCommits).toHaveBeenCalledWith(
      123456,
      "adadev",
      "myproject",
    );
    expect(githubMock.fetchCommits).toHaveBeenCalledWith(
      654321,
      "adadev",
      "myproject",
    );
  });

  it("marks an auth failure as errored and keeps syncing other connections", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    prismaMock.github_connections.findMany.mockResolvedValue([
      cronConnection("project-1", "123456"),
      cronConnection("project-2", "654321"),
    ]);
    githubMock.fetchCommits.mockImplementation((installationId) =>
      installationId === 123456
        ? Promise.reject(new Error("401 Bad credentials"))
        : Promise.resolve({ commits }),
    );

    await expect(syncAllGithubConnections()).resolves.toEqual({
      total: 2,
      synced: 1,
      failed: 1,
    });

    expect(prismaMock.github_connections.update).toHaveBeenCalledWith({
      where: { id: "conn-project-1" },
      data: { status: "error" },
    });
    expect(githubMock.fetchCommits).toHaveBeenCalledTimes(2);
    expect(consoleError).toHaveBeenCalled();
  });

  it("counts connections without an installation as failed without calling GitHub", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    prismaMock.github_connections.findMany.mockResolvedValue([
      cronConnection("project-1", null),
    ]);

    await expect(syncAllGithubConnections()).resolves.toEqual({
      total: 1,
      synced: 0,
      failed: 1,
    });
    expect(githubMock.fetchCommits).not.toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalled();
  });
});

describe("listGithubCommits", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(
      listGithubCommits(USER_ID, PROJECT_ID, { page: 1, perPage: 20 }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(
      listGithubCommits(USER_ID, PROJECT_ID, { page: 1, perPage: 20 }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("throws 400 when there is no connection", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue(null);

    await expect(
      listGithubCommits(USER_ID, PROJECT_ID, { page: 1, perPage: 20 }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("returns mapped commits newest first honoring page and perPage", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue({ id: "conn-1" });
    prismaMock.commits.findMany.mockResolvedValue([commitRow]);
    prismaMock.commits.count.mockResolvedValue(11);

    const result = await listGithubCommits(USER_ID, PROJECT_ID, {
      page: 3,
      perPage: 5,
    });

    expect(prismaMock.commits.findMany).toHaveBeenCalledWith({
      where: { project_id: PROJECT_ID },
      orderBy: [{ authored_at: "desc" }, { sha: "desc" }],
      skip: 10,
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
          created_at: "2026-01-02T01:00:00.000Z",
        },
      ],
      meta: {
        page: 3,
        perpage: 5,
        total: 11,
        totalPage: 3,
      },
    });
  });

  it("returns pagination metadata when the next page exists", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(projectRow);
    prismaMock.github_connections.findUnique.mockResolvedValue({ id: "conn-1" });
    prismaMock.commits.findMany.mockResolvedValue([commitRow]);
    prismaMock.commits.count.mockResolvedValue(2);

    const result = await listGithubCommits(USER_ID, PROJECT_ID, {
      page: 1,
      perPage: 1,
    });

    expect(prismaMock.commits.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 1 }),
    );
    expect(result.commits).toHaveLength(1);
    expect(result.meta).toEqual({
      page: 1,
      perpage: 1,
      total: 2,
      totalPage: 2,
    });
  });
});

describe("validateConnectGithubRepo", () => {
  it("accepts an owner/name repository", () => {
    expect(
      validateConnectGithubRepo({ repo_full_name: "adadev/myproject" }),
    ).toEqual({ repo_full_name: "adadev/myproject" });
  });

  it("throws 422 for a malformed repository name", () => {
    expect(
      getError(() => validateConnectGithubRepo({ repo_full_name: "myproject" }))
        .status,
    ).toBe(422);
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
  it("applies the default page and perPage", () => {
    expect(validateListCommits(new URLSearchParams())).toEqual({
      page: 1,
      perPage: 20,
    });
  });

  it("parses a valid page and perPage", () => {
    expect(
      validateListCommits(new URLSearchParams("page=3&perPage=5")),
    ).toEqual({ page: 3, perPage: 5 });
  });

  it("falls back to defaults for invalid values", () => {
    expect(validateListCommits(new URLSearchParams("perPage=999"))).toEqual({
      page: 1,
      perPage: 20,
    });
    expect(validateListCommits(new URLSearchParams("perPage=abc"))).toEqual({
      page: 1,
      perPage: 20,
    });
    expect(validateListCommits(new URLSearchParams("perPage=0"))).toEqual({
      page: 1,
      perPage: 20,
    });
    expect(validateListCommits(new URLSearchParams("page=0"))).toEqual({
      page: 1,
      perPage: 20,
    });
  });
});

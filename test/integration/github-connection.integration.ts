import { beforeEach, describe, expect, it } from "vitest";
import { POST as createProject } from "@/app/api/projects/route";
import {
  DELETE as deleteConnection,
  GET as getConnection,
} from "@/app/api/projects/[project_id]/github-connection/route";
import { GET as listCommits } from "@/app/api/projects/[project_id]/github-connection/commits/route";
import { POST as createInstallUrl } from "@/app/api/projects/[project_id]/github-connection/install-url/route";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import {
  createGithubConnection,
  getRequest,
  jsonRequest,
  registerUser,
  type TestUser,
} from "./helpers";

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

beforeEach(async () => {
  await truncateAll();
});

describe("auth", () => {
  it("rejects every endpoint without a cookie with 401", async () => {
    const id = crypto.randomUUID();

    const get = await getConnection(
      getRequest(`/api/projects/${id}/github-connection`),
      projectParams(id),
    );
    expect(get.status).toBe(401);

    const remove = await deleteConnection(
      getRequest(`/api/projects/${id}/github-connection`),
      projectParams(id),
    );
    expect(remove.status).toBe(401);

    const install = await createInstallUrl(
      getRequest(`/api/projects/${id}/github-connection/install-url`),
      projectParams(id),
    );
    expect(install.status).toBe(401);

    const commits = await listCommits(
      getRequest(`/api/projects/${id}/github-connection/commits`),
      projectParams(id),
    );
    expect(commits.status).toBe(401);
  });
});

describe("GET /api/projects/{project_id}/github-connection", () => {
  it("returns connected: false for a project without a connection", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await getConnection(
      getRequest(`/api/projects/${project.id}/github-connection`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ connected: false });
  });

  it("returns the connected status", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id, {
      last_synced_sha: "abc123",
      last_synced_at: new Date("2026-01-03T00:00:00.000Z"),
    });

    const response = await getConnection(
      getRequest(`/api/projects/${project.id}/github-connection`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      connected: true,
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      status: "active",
      last_synced_sha: "abc123",
      last_synced_at: "2026-01-03T00:00:00.000Z",
    });
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await getConnection(
      getRequest(`/api/projects/${unknown}/github-connection`, owner.accessCookie),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await getConnection(
      getRequest(
        `/api/projects/${project.id}/github-connection`,
        intruder.accessCookie,
      ),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });
});

describe("DELETE /api/projects/{project_id}/github-connection", () => {
  it("removes the connection row", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);

    const response = await deleteConnection(
      getRequest(`/api/projects/${project.id}/github-connection`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(204);
    await expect(
      prisma.github_connections.findUnique({ where: { project_id: project.id } }),
    ).resolves.toBeNull();
  });

  it("is idempotent when there is no connection", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await deleteConnection(
      getRequest(`/api/projects/${project.id}/github-connection`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(204);
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await deleteConnection(
      getRequest(`/api/projects/${unknown}/github-connection`, owner.accessCookie),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await deleteConnection(
      getRequest(
        `/api/projects/${project.id}/github-connection`,
        intruder.accessCookie,
      ),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });
});

describe("POST /api/projects/{project_id}/github-connection/install-url", () => {
  it("returns a signed GitHub install url", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await createInstallUrl(
      getRequest(`/api/projects/${project.id}/github-connection/install-url`, user.accessCookie),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { install_url: string };
    expect(body.install_url).toContain("https://github.com/apps/");
    expect(body.install_url).toContain("state=");
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await createInstallUrl(
      getRequest(`/api/projects/${unknown}/github-connection/install-url`, owner.accessCookie),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await createInstallUrl(
      getRequest(
        `/api/projects/${project.id}/github-connection/install-url`,
        intruder.accessCookie,
      ),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });
});

describe("GET /api/projects/{project_id}/github-connection/commits", () => {
  async function seedCommit(
    projectId: string,
    sha: string,
    authoredAt: Date,
    message = "commit",
  ) {
    return prisma.commits.create({
      data: {
        project_id: projectId,
        sha,
        message,
        author_name: "Ada Dev",
        author_username: "adadev",
        authored_at: authoredAt,
        url: `https://github.com/adadev/myproject/commit/${sha}`,
      },
    });
  }

  it("returns 409 when there is no connection", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await listCommits(
      getRequest(
        `/api/projects/${project.id}/github-connection/commits`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(409);
  });

  it("returns an empty list when nothing has been synced", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);

    const response = await listCommits(
      getRequest(
        `/api/projects/${project.id}/github-connection/commits`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ commits: [] });
  });

  it("returns commits newest first and honors the limit", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await createGithubConnection(project.id, user.id);
    await seedCommit(project.id, "a".repeat(40), new Date("2026-01-01T00:00:00.000Z"), "older");
    await seedCommit(project.id, "b".repeat(40), new Date("2026-01-03T00:00:00.000Z"), "newer");

    const all = await listCommits(
      getRequest(
        `/api/projects/${project.id}/github-connection/commits`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );
    expect(all.status).toBe(200);
    const allBody = (await all.json()) as { commits: { message: string }[] };
    expect(allBody.commits.map((c) => c.message)).toEqual(["newer", "older"]);

    const limited = await listCommits(
      getRequest(
        `/api/projects/${project.id}/github-connection/commits?limit=1`,
        user.accessCookie,
      ),
      projectParams(project.id),
    );
    const limitedBody = (await limited.json()) as { commits: unknown[] };
    expect(limitedBody.commits).toHaveLength(1);
  });

  it("returns 404 for an unknown project and 403 for another user's", async () => {
    const owner = await registerUser();
    const intruder = await registerUser();
    const project = await createProjectFor(owner);
    const unknown = crypto.randomUUID();

    const missing = await listCommits(
      getRequest(
        `/api/projects/${unknown}/github-connection/commits`,
        owner.accessCookie,
      ),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await listCommits(
      getRequest(
        `/api/projects/${project.id}/github-connection/commits`,
        intruder.accessCookie,
      ),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });
});

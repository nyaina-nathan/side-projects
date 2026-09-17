import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  GET as getConnection,
  POST as connectRepo,
} from "@/app/api/projects/[project_id]/github-connection/route";
import { POST as createProject } from "@/app/api/projects/route";
import { listInstallationRepos } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import { getRequest, jsonRequest, registerUser, type TestUser } from "./helpers";

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();
  return { ...actual, listInstallationRepos: vi.fn() };
});

const mockListRepos = vi.mocked(listInstallationRepos);

function reposResult(value: unknown) {
  return value as Awaited<ReturnType<typeof listInstallationRepos>>;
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

beforeEach(async () => {
  await truncateAll();
  mockListRepos.mockReset();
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

    const missing = await connectRepo(
      jsonRequest(`/api/projects/${unknown}/github-connection`, {
        cookie: owner.accessCookie,
        body: { repo_full_name: "adadev/myproject" },
      }),
      projectParams(unknown),
    );
    expect(missing.status).toBe(404);

    const forbidden = await connectRepo(
      jsonRequest(`/api/projects/${project.id}/github-connection`, {
        cookie: intruder.accessCookie,
        body: { repo_full_name: "adadev/myproject" },
      }),
      projectParams(project.id),
    );
    expect(forbidden.status).toBe(403);
  });

  it("returns 409 when the user has no GitHub installation", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);

    const response = await connectRepo(
      jsonRequest(`/api/projects/${project.id}/github-connection`, {
        cookie: user.accessCookie,
        body: { repo_full_name: "adadev/myproject" },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(409);
  });

  it("returns 409 when the repository is not authorized", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await setInstallation(user);
    mockListRepos.mockResolvedValue(reposResult([]));

    const response = await connectRepo(
      jsonRequest(`/api/projects/${project.id}/github-connection`, {
        cookie: user.accessCookie,
        body: { repo_full_name: "adadev/myproject" },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(409);
  });

  it("creates the connection and returns the status", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    await setInstallation(user);
    mockListRepos.mockResolvedValue(reposResult([repo]));

    const response = await connectRepo(
      jsonRequest(`/api/projects/${project.id}/github-connection`, {
        cookie: user.accessCookie,
        body: { repo_full_name: "adadev/myproject" },
      }),
      projectParams(project.id),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toMatchObject({
      connected: true,
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      status: "active",
    });

    const connection = await prisma.github_connections.findUnique({
      where: { project_id: project.id },
    });
    expect(connection).toMatchObject({
      id_user: user.id,
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      status: "active",
    });

    const status = await getConnection(
      getRequest(`/api/projects/${project.id}/github-connection`, user.accessCookie),
      projectParams(project.id),
    );
    await expect(status.json()).resolves.toMatchObject({
      connected: true,
      repo_name: "myproject",
    });
  });
});

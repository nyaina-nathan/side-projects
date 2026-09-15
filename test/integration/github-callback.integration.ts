import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as githubCallback } from "@/app/api/github/callback/route";
import { POST as createProject } from "@/app/api/projects/route";
import { generateSignedState, listInstallationRepos } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import { getRequest, jsonRequest, registerUser, type TestUser } from "./helpers";

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();
  return { ...actual, listInstallationRepos: vi.fn() };
});

const mockListRepos = vi.mocked(listInstallationRepos);

async function createProjectFor(user: TestUser, title = "My project") {
  const response = await createProject(
    jsonRequest("/api/projects", {
      cookie: user.accessCookie,
      body: { title },
    }),
  );

  return (await response.json()) as { id: string };
}

const repo = {
  owner: { login: "adadev" },
  name: "myproject",
  default_branch: "main",
};

function reposResult(value: unknown) {
  return value as Awaited<ReturnType<typeof listInstallationRepos>>;
}

function callbackUrl(installationId: string, state: string) {
  return `/api/github/callback?installation_id=${installationId}&state=${encodeURIComponent(
    state,
  )}`;
}

beforeEach(async () => {
  await truncateAll();
  mockListRepos.mockReset();
});

describe("GET /api/github/callback", () => {
  it("redirects with missing_params when required params are absent", async () => {
    const response = await githubCallback(getRequest("/api/github/callback"));

    expect(response.status).toBe(302);
    const location = response.headers.get("location") ?? "";
    expect(location).toContain("github=error");
    expect(location).toContain("error=missing_params");
  });

  it("redirects with invalid_state when the state token is invalid", async () => {
    const user = await registerUser();

    const response = await githubCallback(
      getRequest(callbackUrl("123456", "not-a-token"), user.accessCookie),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("error=invalid_state");
  });

  it("redirects with invalid_state when the state user differs from the token", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const state = await generateSignedState({
      projectId: project.id,
      userId: "someone-else",
    });

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("error=invalid_state");
  });

  it("redirects with invalid_state when the project does not exist", async () => {
    const user = await registerUser();
    const state = await generateSignedState({
      projectId: crypto.randomUUID(),
      userId: user.id,
    });

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("error=invalid_state");
  });

  it("redirects with unknown_error when the caller is not authenticated", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const state = await generateSignedState({
      projectId: project.id,
      userId: user.id,
    });

    const response = await githubCallback(getRequest(callbackUrl("123456", state)));

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("error=unknown_error");
  });

  it("redirects with no_repos when the installation has no repositories", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const state = await generateSignedState({
      projectId: project.id,
      userId: user.id,
    });
    mockListRepos.mockResolvedValue(reposResult([]));

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("error=no_repos");
  });

  it("redirects with github_auth_failed when GitHub rejects the installation", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const state = await generateSignedState({
      projectId: project.id,
      userId: user.id,
    });
    mockListRepos.mockRejectedValue(new Error("install not found"));

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toContain("error=github_auth_failed");
  });

  it("persists the connection and redirects to the project on success", async () => {
    const user = await registerUser();
    const project = await createProjectFor(user);
    const state = await generateSignedState({
      projectId: project.id,
      userId: user.id,
    });
    mockListRepos.mockResolvedValue(reposResult([repo]));

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expect(response.status).toBe(302);
    const location = response.headers.get("location") ?? "";
    expect(location).toContain(`/projects/${project.id}`);
    expect(location).toContain("github=connected");

    const connection = await prisma.github_connections.findUnique({
      where: { project_id: project.id },
    });
    expect(connection).toMatchObject({
      installation_id: "123456",
      repo_owner: "adadev",
      repo_name: "myproject",
      default_branch: "main",
      status: "active",
      connected_by_user_id: user.id,
    });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as listRepos } from "@/app/api/github/repos/route";
import { listInstallationRepos } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import { getRequest, registerUser } from "./helpers";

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

beforeEach(async () => {
  await truncateAll();
  mockListRepos.mockReset();
});

describe("GET /api/github/repos", () => {
  it("rejects without a cookie with 401", async () => {
    const response = await listRepos(getRequest("/api/github/repos"));

    expect(response.status).toBe(401);
  });

  it("returns 409 when the user has no GitHub installation", async () => {
    const user = await registerUser();

    const response = await listRepos(
      getRequest("/api/github/repos", user.accessCookie),
    );

    expect(response.status).toBe(409);
  });

  it("returns the user's authorized repositories", async () => {
    const user = await registerUser();
    await prisma.users.update({
      where: { id: user.id },
      data: {
        github_installation_id: "123456",
        github_connected_at: new Date(),
      },
    });
    mockListRepos.mockResolvedValue(reposResult([repo]));

    const response = await listRepos(
      getRequest("/api/github/repos", user.accessCookie),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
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
    expect(mockListRepos).toHaveBeenCalledWith(123456);
  });

  it("returns 502 when GitHub authentication fails", async () => {
    const user = await registerUser();
    await prisma.users.update({
      where: { id: user.id },
      data: { github_installation_id: "123456" },
    });
    mockListRepos.mockRejectedValue(new Error("nope"));

    const response = await listRepos(
      getRequest("/api/github/repos", user.accessCookie),
    );

    expect(response.status).toBe(502);
  });
});

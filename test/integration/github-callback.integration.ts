import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as githubCallback } from "@/app/api/github/callback/route";
import { generateSignedState, listInstallationRepos } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import { getRequest, registerUser } from "./helpers";

vi.mock("@/lib/github", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/github")>();
  return { ...actual, listInstallationRepos: vi.fn() };
});

const mockListRepos = vi.mocked(listInstallationRepos);

function callbackUrl(installationId: string, state: string) {
  return `/api/github/callback?installation_id=${installationId}&state=${encodeURIComponent(
    state,
  )}`;
}

function expectHomeRedirect(response: Response) {
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toContain("/home");
}

beforeEach(async () => {
  await truncateAll();
  mockListRepos.mockReset();
});

describe("GET /api/github/callback", () => {
  it("redirects home when required params are absent", async () => {
    const response = await githubCallback(getRequest("/api/github/callback"));

    expectHomeRedirect(response);
  });

  it("redirects home without storing anything when the state token is invalid", async () => {
    const user = await registerUser();

    const response = await githubCallback(
      getRequest(callbackUrl("123456", "not-a-token"), user.accessCookie),
    );

    expectHomeRedirect(response);
    const stored = await prisma.users.findUnique({ where: { id: user.id } });
    expect(stored?.github_installation_id).toBeNull();
  });

  it("redirects home without storing anything when the state user differs from the token", async () => {
    const user = await registerUser();
    const state = await generateSignedState({ userId: "someone-else" });

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expectHomeRedirect(response);
    const stored = await prisma.users.findUnique({ where: { id: user.id } });
    expect(stored?.github_installation_id).toBeNull();
  });

  it("redirects home without storing anything when the caller is not authenticated", async () => {
    const user = await registerUser();
    const state = await generateSignedState({ userId: user.id });

    const response = await githubCallback(getRequest(callbackUrl("123456", state)));

    expectHomeRedirect(response);
    const stored = await prisma.users.findUnique({ where: { id: user.id } });
    expect(stored?.github_installation_id).toBeNull();
  });

  it("does not store anything when the installation is not accessible", async () => {
    const user = await registerUser();
    const state = await generateSignedState({ userId: user.id });
    mockListRepos.mockRejectedValue(new Error("not found"));

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expectHomeRedirect(response);
    const stored = await prisma.users.findUnique({ where: { id: user.id } });
    expect(stored?.github_installation_id).toBeNull();
  });

  it("verifies the installation, stores it on the user, and redirects home", async () => {
    const user = await registerUser();
    const state = await generateSignedState({ userId: user.id });
    mockListRepos.mockResolvedValue([]);

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expectHomeRedirect(response);
    expect(mockListRepos).toHaveBeenCalledWith(123456);

    const stored = await prisma.users.findUnique({ where: { id: user.id } });
    expect(stored?.github_installation_id).toBe("123456");
    expect(stored?.github_connected_at).not.toBeNull();
  });
});

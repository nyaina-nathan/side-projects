import { beforeEach, describe, expect, it } from "vitest";
import { GET as githubCallback } from "@/app/api/github/callback/route";
import { generateSignedState } from "@/lib/github";
import { prisma } from "@/lib/prisma";
import { truncateAll } from "./db";
import { getRequest, registerUser } from "./helpers";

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

  it("stores the installation on the user and redirects home on success", async () => {
    const user = await registerUser();
    const state = await generateSignedState({ userId: user.id });

    const response = await githubCallback(
      getRequest(callbackUrl("123456", state), user.accessCookie),
    );

    expectHomeRedirect(response);

    const stored = await prisma.users.findUnique({ where: { id: user.id } });
    expect(stored?.github_installation_id).toBe("123456");
    expect(stored?.github_connected_at).not.toBeNull();
  });
});

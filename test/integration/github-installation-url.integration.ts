import { beforeEach, describe, expect, it } from "vitest";
import { POST as createInstallUrl } from "@/app/api/github/installation-url/route";
import { truncateAll } from "./db";
import { jsonRequest, registerUser } from "./helpers";

beforeEach(async () => {
  await truncateAll();
});

describe("POST /api/github/installation-url", () => {
  it("rejects without a cookie with 401", async () => {
    const response = await createInstallUrl(
      jsonRequest("/api/github/installation-url"),
    );

    expect(response.status).toBe(401);
  });

  it("returns a signed GitHub install url", async () => {
    const user = await registerUser();

    const response = await createInstallUrl(
      jsonRequest("/api/github/installation-url", {
        cookie: user.accessCookie,
      }),
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { install_url: string };
    expect(body.install_url).toContain("https://github.com/apps/");
    expect(body.install_url).toContain("state=");
  });
});

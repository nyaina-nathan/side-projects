import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`redirect:${url}`);
    this.name = "RedirectSignal";
  }
}

const cookiesMock = vi.hoisted(() => vi.fn());
const redirectMock = vi.hoisted(() => vi.fn());
const verifyAccessTokenMock = vi.hoisted(() => vi.fn());
const getUserProfileMock = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({ cookies: cookiesMock }));
vi.mock("next/navigation", () => ({ redirect: redirectMock }));
vi.mock("@/lib/auth", () => ({ verifyAccessToken: verifyAccessTokenMock }));
vi.mock("@/services/auth.services", () => ({
  getUserProfile: getUserProfileMock,
}));

import { requireCurrentUserProfile } from "@/lib/current-user";

const PROFILE = {
  id: "user-1",
  email: "dev@example.com",
  full_name: "Ada Dev",
  username: "adadev",
};

function cookieStore(value: string | undefined) {
  return {
    get: vi.fn().mockReturnValue(value ? { name: "access_token", value } : undefined),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  redirectMock.mockImplementation((url: string) => {
    throw new RedirectSignal(url);
  });
});

describe("requireCurrentUserProfile", () => {
  it("redirects to login when the access token cookie is missing", async () => {
    cookiesMock.mockResolvedValue(cookieStore(undefined));

    await expect(requireCurrentUserProfile()).rejects.toMatchObject({
      url: "/login",
    });

    expect(verifyAccessTokenMock).not.toHaveBeenCalled();
    expect(getUserProfileMock).not.toHaveBeenCalled();
  });

  it("redirects to login when the access token is invalid", async () => {
    cookiesMock.mockResolvedValue(cookieStore("bad-token"));
    verifyAccessTokenMock.mockResolvedValue(null);

    await expect(requireCurrentUserProfile()).rejects.toMatchObject({
      url: "/login",
    });

    expect(getUserProfileMock).not.toHaveBeenCalled();
  });

  it("redirects to login when the user no longer exists", async () => {
    cookiesMock.mockResolvedValue(cookieStore("good-token"));
    verifyAccessTokenMock.mockResolvedValue({
      sub: "user-1",
      email: "dev@example.com",
    });
    getUserProfileMock.mockRejectedValue(new Error("not found"));

    await expect(requireCurrentUserProfile()).rejects.toMatchObject({
      url: "/login",
    });
  });

  it("returns the profile for a valid token", async () => {
    cookiesMock.mockResolvedValue(cookieStore("good-token"));
    verifyAccessTokenMock.mockResolvedValue({
      sub: "user-1",
      email: "dev@example.com",
    });
    getUserProfileMock.mockResolvedValue(PROFILE);

    await expect(requireCurrentUserProfile()).resolves.toEqual(PROFILE);

    expect(getUserProfileMock).toHaveBeenCalledWith("user-1");
  });
});

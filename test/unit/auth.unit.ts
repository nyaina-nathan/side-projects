import { Prisma } from "@/prisma/generated/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/errors";

const prismaMock = vi.hoisted(() => ({
  users: {
    create: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  refresh_tokens: {
    create: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
}));

const authMock = vi.hoisted(() => ({
  DUMMY_PASSWORD_HASH: "$2b$12$dummyhashvalueforlogin",
  REFRESH_TOKEN_TTL_SECONDS: 60 * 60 * 24 * 30,
  REFRESH_ROTATION_THRESHOLD_SECONDS: 60 * 60 * 24,
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  signAccessToken: vi.fn(),
  generateRefreshToken: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/auth", () => authMock);
vi.mock("@/lib/cloudinary", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cloudinary")>();
  return { ...actual, deleteImage: vi.fn() };
});

import { deleteImage } from "@/lib/cloudinary";
import {
  getUserProfile,
  login,
  refresh,
  signup,
  updateCurrentUser,
} from "@/services/auth.services";
import {
  validateLogin,
  validateRefreshToken,
  validateSignup,
  validateUpdateCurrentUser,
} from "@/validators/auth.validators";

const baseUser = {
  id: "user-1",
  email: "dev@example.com",
  full_name: "Ada Dev",
  username: "adadev",
  bio: "Building small things.",
  profile_picture_url: "https://example.com/avatars/ada.png",
  password_hash: "hashed-password",
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-01T00:00:00.000Z"),
};

const signupInput = {
  email: "dev@example.com",
  password: "password123",
  full_name: "Ada Dev",
  username: "adadev",
  bio: "Building small things.",
  profile_picture_url: "https://example.com/avatars/ada.png",
};

function createKnownError(code: string) {
  return new Prisma.PrismaClientKnownRequestError("boom", {
    code,
    clientVersion: "test",
  });
}

function storedToken(
  overrides: Partial<{
    id: string;
    id_user: string;
    value: string;
    status: string;
    validity_end: Date;
  }> = {},
) {
  return {
    id: "token-1",
    id_user: baseUser.id,
    value: "refresh-token",
    status: "active",
    validity_end: new Date(Date.now() + 2_592_000_000),
    ...overrides,
  };
}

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
  authMock.hashPassword.mockResolvedValue("hashed-password");
  authMock.verifyPassword.mockResolvedValue(true);
  authMock.signAccessToken.mockResolvedValue("access-token");
  authMock.generateRefreshToken.mockReturnValue("refresh-token");
  prismaMock.refresh_tokens.create.mockResolvedValue({});
  prismaMock.refresh_tokens.updateMany.mockResolvedValue({ count: 1 });
});

describe("signup", () => {
  it("hashes the password, creates the user and issues tokens", async () => {
    prismaMock.users.create.mockResolvedValue(baseUser);

    const result = await signup(signupInput);

    expect(authMock.hashPassword).toHaveBeenCalledWith("password123");
    expect(prismaMock.users.create).toHaveBeenCalledWith({
      data: {
        email: "dev@example.com",
        password_hash: "hashed-password",
        full_name: "Ada Dev",
        username: "adadev",
        bio: "Building small things.",
        profile_picture_url: "https://example.com/avatars/ada.png",
      },
    });
    expect(authMock.signAccessToken).toHaveBeenCalledWith({
      sub: "user-1",
      email: "dev@example.com",
    });
    expect(prismaMock.refresh_tokens.create).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      user: {
        id: "user-1",
        email: "dev@example.com",
        full_name: "Ada Dev",
        username: "adadev",
        bio: "Building small things.",
        profile_picture_url: "https://example.com/avatars/ada.png",
        created_at: "2026-01-01T00:00:00.000Z",
      },
      access_token: "access-token",
      refresh_token: "refresh-token",
    });
  });

  it("persists the refresh token with a validity end in the future", async () => {
    prismaMock.users.create.mockResolvedValue(baseUser);

    await signup(signupInput);

    const createArgs = prismaMock.refresh_tokens.create.mock.calls[0][0];
    expect(createArgs.data.id_user).toBe("user-1");
    expect(createArgs.data.value).toBe("refresh-token");
    expect(createArgs.data.validity_end.getTime()).toBeGreaterThan(Date.now());
  });

  it("throws 409 when the email is already used", async () => {
    prismaMock.users.create.mockRejectedValue(createKnownError("P2002"));

    await expect(signup(signupInput)).rejects.toMatchObject({
      status: 409,
      title: "Conflict",
      message: "Email already in use",
      origin: "auth",
    });
  });

  it("rethrows other known Prisma errors", async () => {
    prismaMock.users.create.mockRejectedValue(createKnownError("P2003"));

    await expect(signup(signupInput)).rejects.toMatchObject({
      name: "PrismaClientKnownRequestError",
    });
  });

  it("rethrows unknown errors", async () => {
    const error = new Error("db down");
    prismaMock.users.create.mockRejectedValue(error);

    await expect(signup(signupInput)).rejects.toBe(error);
  });
});

describe("login", () => {
  it("rejects with 401 and still runs a dummy compare when the user is missing", async () => {
    prismaMock.users.findUnique.mockResolvedValue(null);
    authMock.verifyPassword.mockResolvedValue(false);

    await expect(
      login({ email: "dev@example.com", password: "password123" }),
    ).rejects.toMatchObject({
      status: 401,
      message: "Invalid email or password",
    });

    expect(authMock.verifyPassword).toHaveBeenCalledWith(
      "password123",
      authMock.DUMMY_PASSWORD_HASH,
    );
  });

  it("rejects with 401 when the password does not match", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    authMock.verifyPassword.mockResolvedValue(false);

    await expect(
      login({ email: "dev@example.com", password: "password123" }),
    ).rejects.toMatchObject({ status: 401 });

    expect(authMock.verifyPassword).toHaveBeenCalledWith(
      "password123",
      "hashed-password",
    );
  });

  it("returns the user and tokens on success", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);

    const result = await login({
      email: "dev@example.com",
      password: "password123",
    });

    expect(result.user.email).toBe("dev@example.com");
    expect(result.access_token).toBe("access-token");
    expect(result.refresh_token).toBe("refresh-token");
  });
});

describe("refresh", () => {
  it("rejects with 401 when the token does not exist", async () => {
    prismaMock.refresh_tokens.findUnique.mockResolvedValue(null);

    await expect(refresh("missing")).rejects.toMatchObject({
      status: 401,
      message: "Missing or invalid refresh token",
    });
  });

  it("rejects with 401 when the token is not active", async () => {
    prismaMock.refresh_tokens.findUnique.mockResolvedValue(
      storedToken({ status: "revoked" }),
    );

    await expect(refresh("refresh-token")).rejects.toMatchObject({
      status: 401,
    });
  });

  it("rejects with 401 when the token is expired", async () => {
    prismaMock.refresh_tokens.findUnique.mockResolvedValue(
      storedToken({ validity_end: new Date(Date.now() - 1_000) }),
    );

    await expect(refresh("refresh-token")).rejects.toMatchObject({
      status: 401,
    });
  });

  it("rejects with 401 when the user no longer exists", async () => {
    prismaMock.refresh_tokens.findUnique.mockResolvedValue(storedToken());
    prismaMock.users.findUnique.mockResolvedValue(null);

    await expect(refresh("refresh-token")).rejects.toMatchObject({
      status: 401,
    });
  });

  it("issues only a new access token when the refresh token is not near expiry", async () => {
    prismaMock.refresh_tokens.findUnique.mockResolvedValue(storedToken());
    prismaMock.users.findUnique.mockResolvedValue(baseUser);

    const result = await refresh("refresh-token");

    expect(result).toEqual({ access_token: "access-token" });
    expect(prismaMock.refresh_tokens.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.refresh_tokens.create).not.toHaveBeenCalled();
  });

  it("rotates the refresh token when it is within the threshold", async () => {
    prismaMock.refresh_tokens.findUnique.mockResolvedValue(
      storedToken({ validity_end: new Date(Date.now() + 60 * 60 * 1000) }),
    );
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    authMock.generateRefreshToken.mockReturnValue("new-refresh-token");

    const result = await refresh("refresh-token");

    expect(prismaMock.refresh_tokens.updateMany).toHaveBeenCalledWith({
      where: { id: "token-1", status: "active" },
      data: { status: "revoked" },
    });
    expect(prismaMock.refresh_tokens.create).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      access_token: "access-token",
      refresh_token: "new-refresh-token",
    });
  });

  it("rejects with 401 when the token was already rotated concurrently", async () => {
    prismaMock.refresh_tokens.findUnique.mockResolvedValue(
      storedToken({ validity_end: new Date(Date.now() + 60 * 60 * 1000) }),
    );
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    prismaMock.refresh_tokens.updateMany.mockResolvedValue({ count: 0 });

    await expect(refresh("refresh-token")).rejects.toMatchObject({
      status: 401,
    });
  });
});

describe("getUserProfile", () => {
  it("returns the mapped profile", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);

    await expect(getUserProfile("user-1")).resolves.toEqual({
      id: "user-1",
      email: "dev@example.com",
      full_name: "Ada Dev",
      username: "adadev",
      bio: "Building small things.",
      profile_picture_url: "https://example.com/avatars/ada.png",
    });
  });

  it("rejects with 401 when the user is missing", async () => {
    prismaMock.users.findUnique.mockResolvedValue(null);

    await expect(getUserProfile("user-1")).rejects.toMatchObject({
      status: 401,
      message: "Missing or invalid access token",
    });
  });
});

describe("updateCurrentUser", () => {
  it("updates only the provided fields", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    prismaMock.users.update.mockResolvedValue({
      ...baseUser,
      full_name: "Ada Lovelace",
    });

    const result = await updateCurrentUser("user-1", {
      full_name: "Ada Lovelace",
    });

    expect(prismaMock.users.findFirst).not.toHaveBeenCalled();
    expect(prismaMock.users.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { full_name: "Ada Lovelace" },
    });
    expect(result.full_name).toBe("Ada Lovelace");
  });

  it("rejects a taken username with 409 using a case-insensitive check", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    prismaMock.users.findFirst.mockResolvedValue({ id: "user-2" });

    await expect(
      updateCurrentUser("user-1", { username: "NewName" }),
    ).rejects.toMatchObject({
      status: 409,
      title: "Conflict",
      message: "Username already taken",
      origin: "auth",
    });

    expect(prismaMock.users.findFirst).toHaveBeenCalledWith({
      where: {
        username: { equals: "NewName", mode: "insensitive" },
        id: { not: "user-1" },
      },
      select: { id: true },
    });
    expect(prismaMock.users.update).not.toHaveBeenCalled();
  });

  it("updates the username when it is free", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    prismaMock.users.findFirst.mockResolvedValue(null);
    prismaMock.users.update.mockResolvedValue({
      ...baseUser,
      username: "ada",
    });

    await updateCurrentUser("user-1", { username: "ada" });

    expect(prismaMock.users.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { username: "ada" },
    });
  });

  it("clears bio and profile picture with empty strings", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    prismaMock.users.update.mockResolvedValue({
      ...baseUser,
      bio: "",
      profile_picture_url: "",
    });

    const result = await updateCurrentUser("user-1", {
      bio: "",
      profile_picture_url: "",
    });

    expect(prismaMock.users.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { bio: "", profile_picture_url: "" },
    });
    expect(result.bio).toBe("");
  });

  it("stores null as null", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    prismaMock.users.update.mockResolvedValue({ ...baseUser, bio: null });

    await updateCurrentUser("user-1", { bio: null });

    expect(prismaMock.users.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { bio: null },
    });
  });

  it("rejects with 401 when the user is missing", async () => {
    prismaMock.users.findUnique.mockResolvedValue(null);

    await expect(
      updateCurrentUser("user-1", { full_name: "Ada" }),
    ).rejects.toMatchObject({
      status: 401,
      message: "Missing or invalid access token",
    });
  });

  it("deletes the previous Cloudinary picture after a successful update", async () => {
    prismaMock.users.findUnique.mockResolvedValue({
      ...baseUser,
      profile_picture_url:
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1789900235/side_projects/test_hafa.png",
    });
    prismaMock.users.update.mockResolvedValue({
      ...baseUser,
      profile_picture_url:
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/side_projects/new.png",
    });

    await updateCurrentUser("user-1", {
      profile_picture_url:
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/side_projects/new.png",
    });

    expect(vi.mocked(deleteImage)).toHaveBeenCalledWith(
      "side_projects/test_hafa",
    );
    expect(prismaMock.users.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: {
        profile_picture_url:
          "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/side_projects/new.png",
      },
    });
  });

  it("does not delete when the previous picture is not on Cloudinary", async () => {
    prismaMock.users.findUnique.mockResolvedValue(baseUser);
    prismaMock.users.update.mockResolvedValue({
      ...baseUser,
      profile_picture_url: "https://example.com/avatars/new.png",
    });

    await updateCurrentUser("user-1", {
      profile_picture_url: "https://example.com/avatars/new.png",
    });

    expect(vi.mocked(deleteImage)).not.toHaveBeenCalled();
  });

  it("does not delete when the picture is cleared", async () => {
    prismaMock.users.findUnique.mockResolvedValue({
      ...baseUser,
      profile_picture_url:
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/side_projects/old.png",
    });
    prismaMock.users.update.mockResolvedValue({
      ...baseUser,
      profile_picture_url: "",
    });

    await updateCurrentUser("user-1", { profile_picture_url: "" });

    expect(vi.mocked(deleteImage)).not.toHaveBeenCalled();
  });

  it("does not fail when deleting the previous picture fails", async () => {
    prismaMock.users.findUnique.mockResolvedValue({
      ...baseUser,
      profile_picture_url:
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/side_projects/old.png",
    });
    prismaMock.users.update.mockResolvedValue({
      ...baseUser,
      profile_picture_url:
        "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/side_projects/new.png",
    });
    vi.mocked(deleteImage).mockRejectedValue(
      new AppError("Internal Server Error", 500, "Image deletion failed", "upload"),
    );
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      updateCurrentUser("user-1", {
        profile_picture_url:
          "https://res.cloudinary.com/ovrsv8lw/image/upload/v1/side_projects/new.png",
      }),
    ).resolves.toMatchObject({ id: "user-1" });

    expect(vi.mocked(deleteImage)).toHaveBeenCalledWith("side_projects/old");
    expect(consoleSpy).toHaveBeenCalled();

    consoleSpy.mockRestore();
  });
});

describe("validateSignup", () => {
  it("normalizes the email", () => {
    expect(
      validateSignup({
        email: "  Dev@Example.COM ",
        password: "password123",
        full_name: "Ada",
        username: "ada",
      }),
    ).toEqual({
      email: "dev@example.com",
      password: "password123",
      full_name: "Ada",
      username: "ada",
      bio: null,
      profile_picture_url: null,
    });
  });

  it("accepts an optional bio and profile picture URL", () => {
    expect(
      validateSignup({
        ...signupInput,
        profile_picture_url: " https://example.com/avatars/ada.png ",
      }),
    ).toEqual({
      ...signupInput,
      profile_picture_url: "https://example.com/avatars/ada.png",
    });
  });

  it("throws 422 for an invalid profile picture URL", () => {
    const error = getError(() =>
      validateSignup({ ...signupInput, profile_picture_url: "not-a-url" }),
    );

    expect(error.message).toContain("Invalid fields:");
    expect(error.message).toContain("profile_picture_url");
  });

  it("throws 422 for a missing body", () => {
    const error = getError(() => validateSignup(undefined));

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(422);
    expect(error.message).toBe(
      "Missing request body. Please provide: email, password, full_name, username.",
    );
  });

  it("throws 422 listing missing fields", () => {
    const error = getError(() => validateSignup({}));

    expect(error.message).toContain("Missing required fields:");
    expect(error.message).toContain("email");
  });

  it("throws 422 for invalid values", () => {
    const error = getError(() =>
      validateSignup({
        email: "bad",
        password: "short",
        full_name: "",
        username: "",
      }),
    );

    expect(error.message).toContain("Invalid fields:");
  });

  it("throws 422 for unrecognized fields", () => {
    const error = getError(() =>
      validateSignup({ ...signupInput, extra: 1 }),
    );

    expect(error.message).toContain("Unrecognized fields: extra.");
  });
});

describe("validateUpdateCurrentUser", () => {
  it("returns only the provided fields and trims them", () => {
    expect(validateUpdateCurrentUser({ full_name: "  Ada  " })).toEqual({
      full_name: "Ada",
    });
  });

  it("accepts and trims a profile picture URL", () => {
    expect(
      validateUpdateCurrentUser({
        profile_picture_url: " https://example.com/a.png ",
      }),
    ).toEqual({ profile_picture_url: "https://example.com/a.png" });
  });

  it("accepts empty strings for bio and profile picture", () => {
    expect(
      validateUpdateCurrentUser({ bio: "", profile_picture_url: "" }),
    ).toEqual({ bio: "", profile_picture_url: "" });
  });

  it("accepts null for bio and profile picture", () => {
    expect(
      validateUpdateCurrentUser({ bio: null, profile_picture_url: null }),
    ).toEqual({ bio: null, profile_picture_url: null });
  });

  it("throws 422 for an empty body", () => {
    const error = getError(() => validateUpdateCurrentUser({}));

    expect(error.status).toBe(422);
    expect(error.message).toContain("At least one of");
  });

  it("throws 422 for a missing body", () => {
    const error = getError(() => validateUpdateCurrentUser(undefined));

    expect(error.status).toBe(422);
    expect(error.message).toBe(
      "Missing request body. Please provide: full_name, username, bio, profile_picture_url.",
    );
  });

  it("rejects empty full_name and username", () => {
    expect(
      getError(() => validateUpdateCurrentUser({ full_name: "" })).status,
    ).toBe(422);
    expect(
      getError(() => validateUpdateCurrentUser({ username: "   " })).status,
    ).toBe(422);
  });

  it("throws 422 for an invalid profile picture URL", () => {
    const error = getError(() =>
      validateUpdateCurrentUser({ profile_picture_url: "not-a-url" }),
    );

    expect(error.message).toContain("Invalid fields:");
    expect(error.message).toContain("profile_picture_url");
  });

  it("throws 422 for unrecognized fields", () => {
    const error = getError(() =>
      validateUpdateCurrentUser({ email: "dev@example.com" }),
    );

    expect(error.message).toContain("Unrecognized fields: email.");
  });
});

describe("validateLogin", () => {
  it("normalizes the email", () => {
    expect(validateLogin({ email: " DEV@EXAMPLE.COM ", password: "x" })).toEqual(
      { email: "dev@example.com", password: "x" },
    );
  });

  it("throws 422 for a missing body", () => {
    const error = getError(() => validateLogin(null));

    expect(error.status).toBe(422);
    expect(error.message).toBe(
      "Missing request body. Please provide: email, password.",
    );
  });
});

describe("validateRefreshToken", () => {
  it("returns the token when present", () => {
    expect(validateRefreshToken("refresh-token")).toBe("refresh-token");
  });

  it("throws 401 when missing or blank", () => {
    expect(getError(() => validateRefreshToken(undefined))).toMatchObject({
      status: 401,
      message: "Missing or invalid refresh token",
    });
    expect(getError(() => validateRefreshToken(""))).toMatchObject({
      status: 401,
    });
  });
});

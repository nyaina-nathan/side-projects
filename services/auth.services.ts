import { Prisma } from "@/prisma/generated/client";
import {
  DUMMY_PASSWORD_HASH,
  generateRefreshToken,
  hashPassword,
  REFRESH_ROTATION_THRESHOLD_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  signAccessToken,
  verifyPassword,
} from "@/lib/auth";
import { deleteImage, extractPublicId } from "@/lib/cloudinary";
import { AppError, conflict } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  AuthResponse,
  LoginInput,
  RefreshResult,
  SignupInput,
  TokenPair,
  UpdateCurrentUserInput,
  User,
  UserProfile,
} from "@/types/auth.types";

type AuthUser = {
  id: string;
  email: string;
  full_name: string | null;
  username: string | null;
  bio: string | null;
  profile_picture_url: string | null;
  created_at: Date;
};

function toUser(user: AuthUser): User {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    username: user.username,
    bio: user.bio,
    profile_picture_url: user.profile_picture_url,
    created_at: user.created_at.toISOString(),
  };
}

function toUserProfile(user: AuthUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    username: user.username,
    bio: user.bio,
    profile_picture_url: user.profile_picture_url,
  };
}

async function issueRefreshToken(userId: string): Promise<string> {
  const refresh_token = generateRefreshToken();
  await prisma.refresh_tokens.create({
    data: {
      id_user: userId,
      value: refresh_token,
      validity_end: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    },
  });

  return refresh_token;
}

async function issueTokens(user: AuthUser): Promise<TokenPair> {
  const access_token = await signAccessToken({
    sub: user.id,
    email: user.email,
  });

  const refresh_token = await issueRefreshToken(user.id);

  return { access_token, refresh_token };
}

function invalidCredentials(): AppError {
  return new AppError("Unauthorized", 401, "Invalid email or password", "auth");
}

function invalidRefreshToken(): AppError {
  return new AppError(
    "Unauthorized",
    401,
    "Missing or invalid refresh token",
    "auth",
  );
}

function invalidAccessToken(): AppError {
  return new AppError(
    "Unauthorized",
    401,
    "Missing or invalid access token",
    "auth",
  );
}

export async function signup(input: SignupInput): Promise<AuthResponse> {
  const password_hash = await hashPassword(input.password);

  let user;
  try {
    user = await prisma.users.create({
      data: {
        email: input.email,
        password_hash,
        full_name: input.full_name,
        username: input.username,
        bio: input.bio,
        profile_picture_url: input.profile_picture_url,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AppError("Conflict", 409, "Email already in use", "auth");
    }
    throw error;
  }

  return { user: toUser(user), ...(await issueTokens(user)) };
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  const user = await prisma.users.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    throw invalidCredentials();
  }

  const passwordMatches = await verifyPassword(
    input.password,
    user.password_hash,
  );

  if (!passwordMatches) {
    throw invalidCredentials();
  }

  return { user: toUser(user), ...(await issueTokens(user)) };
}

export async function refresh(refreshToken: string): Promise<RefreshResult> {
  const stored = await prisma.refresh_tokens.findUnique({
    where: { value: refreshToken },
  });

  if (
    !stored ||
    stored.status !== "active" ||
    stored.validity_end.getTime() <= Date.now()
  ) {
    throw invalidRefreshToken();
  }

  const user = await prisma.users.findUnique({ where: { id: stored.id_user } });

  if (!user) {
    throw invalidRefreshToken();
  }

  const access_token = await signAccessToken({
    sub: user.id,
    email: user.email,
  });

  const remainingMs = stored.validity_end.getTime() - Date.now();

  if (remainingMs >= REFRESH_ROTATION_THRESHOLD_SECONDS * 1000) {
    return { access_token };
  }

  const revoked = await prisma.refresh_tokens.updateMany({
    where: { id: stored.id, status: "active" },
    data: { status: "revoked" },
  });

  if (revoked.count === 0) {
    throw invalidRefreshToken();
  }

  const refresh_token = await issueRefreshToken(user.id);

  return { access_token, refresh_token };
}

export async function logout(refreshToken: string): Promise<void> {
  await prisma.refresh_tokens.updateMany({
    where: { value: refreshToken, status: "active" },
    data: { status: "revoked" },
  });
}

export async function getUserProfile(userId: string): Promise<UserProfile> {
  const user = await prisma.users.findUnique({ where: { id: userId } });

  if (!user) {
    throw invalidAccessToken();
  }

  return toUserProfile(user);
}

export async function updateCurrentUser(
  userId: string,
  input: UpdateCurrentUserInput,
): Promise<UserProfile> {
  const user = await prisma.users.findUnique({ where: { id: userId } });

  if (!user) {
    throw invalidAccessToken();
  }

  const data: Prisma.usersUpdateInput = {};

  if (input.username !== undefined) {
    const taken = await prisma.users.findFirst({
      where: {
        username: { equals: input.username, mode: "insensitive" },
        id: { not: userId },
      },
      select: { id: true },
    });

    if (taken) {
      throw conflict("Username already taken", "auth");
    }

    data.username = input.username;
  }

  if (input.full_name !== undefined) {
    data.full_name = input.full_name;
  }

  if (input.bio !== undefined) {
    data.bio = input.bio;
  }

  if (input.profile_picture_url !== undefined) {
    data.profile_picture_url = input.profile_picture_url;
  }

  const updated = await prisma.users.update({
    where: { id: userId },
    data,
  });

  if (
    input.profile_picture_url &&
    input.profile_picture_url !== user.profile_picture_url &&
    user.profile_picture_url
  ) {
    const publicId = extractPublicId(user.profile_picture_url);

    if (publicId) {
      try {
        await deleteImage(publicId);
      } catch (error) {
        console.error(error);
      }
    }
  }

  return toUserProfile(updated);
}

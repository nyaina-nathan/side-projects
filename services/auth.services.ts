import { Prisma } from "@/prisma/generated/client";
import {
  DUMMY_PASSWORD_HASH,
  generateRefreshToken,
  hashPassword,
  REFRESH_TOKEN_TTL_SECONDS,
  signAccessToken,
  verifyPassword,
} from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type {
  AuthResponse,
  LoginInput,
  SignupInput,
  TokenPair,
  User,
} from "@/types/auth.types";

type AuthUser = {
  id: string;
  email: string;
  full_name: string | null;
  username: string | null;
  created_at: Date;
};

function toUser(user: AuthUser): User {
  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    username: user.username,
    created_at: user.created_at.toISOString(),
  };
}

async function issueTokens(user: AuthUser): Promise<TokenPair> {
  const access_token = await signAccessToken({
    sub: user.id,
    email: user.email,
  });

  const refresh_token = generateRefreshToken();
  await prisma.refresh_tokens.create({
    data: {
      id_user: user.id,
      value: refresh_token,
      validity_end: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    },
  });

  return { access_token, refresh_token };
}

function invalidCredentials(): AppError {
  return new AppError("Unauthorized", 401, "Invalid email or password", "auth");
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

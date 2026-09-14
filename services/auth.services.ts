import { Prisma } from "@/prisma/generated/client";
import {
  generateRefreshToken,
  hashPassword,
  REFRESH_TOKEN_TTL_SECONDS,
  signAccessToken,
} from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { AuthResponse, SignupInput } from "@/types/auth.types";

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

  return {
    user: {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      username: user.username,
      created_at: user.created_at.toISOString(),
    },
    access_token,
    refresh_token,
  };
}

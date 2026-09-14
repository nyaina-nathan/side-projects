import { randomBytes } from "node:crypto";
import { compare, hash } from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import type { AccessTokenPayload } from "@/types/auth.types";

const PASSWORD_SALT_ROUNDS = 12;

export const ACCESS_TOKEN_TTL_SECONDS = 60 * 15;
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
export const REFRESH_ROTATION_THRESHOLD_SECONDS = 60 * 60 * 24;

// Valid bcrypt hash of an unknown random value. Used to keep login timing
// constant when the email does not match any user, preventing enumeration.
export const DUMMY_PASSWORD_HASH =
  "$2b$12$5nxKKCjS4Oi9tegUcMAb7ueZGv0.094PpDqhRzwruFzDk2pbj4xjS";

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  throw new Error("JWT_SECRET is not set");
}

const secret = new TextEncoder().encode(jwtSecret);

export function hashPassword(password: string): Promise<string> {
  return hash(password, PASSWORD_SALT_ROUNDS);
}

export function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return compare(password, passwordHash);
}

export function signAccessToken(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({ email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_TTL_SECONDS}s`)
    .sign(secret);
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

export async function verifyAccessToken(
  token: string,
): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);

    if (typeof payload.sub !== "string" || typeof payload.email !== "string") {
      return null;
    }

    return { sub: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

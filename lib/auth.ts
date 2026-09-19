import { randomBytes } from "node:crypto";
import { compare, hash } from "bcryptjs";

export {
  ACCESS_TOKEN_TTL_SECONDS,
  signAccessToken,
  verifyAccessToken,
} from "@/lib/tokens";

const PASSWORD_SALT_ROUNDS = 12;

export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
export const REFRESH_ROTATION_THRESHOLD_SECONDS = 60 * 60 * 24;

// Valid bcrypt hash of an unknown random value. Used to keep login timing
// constant when the email does not match any user, preventing enumeration.
export const DUMMY_PASSWORD_HASH =
  "$2b$12$5nxKKCjS4Oi9tegUcMAb7ueZGv0.094PpDqhRzwruFzDk2pbj4xjS";

export function hashPassword(password: string): Promise<string> {
  return hash(password, PASSWORD_SALT_ROUNDS);
}

export function verifyPassword(
  password: string,
  passwordHash: string,
): Promise<boolean> {
  return compare(password, passwordHash);
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString("base64url");
}

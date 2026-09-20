import { z } from "zod";
import { AppError } from "@/lib/errors";
import type { LoginInput, SignupInput } from "@/types/auth.types";
import { validate } from "@/validators/validation";

const SIGNUP_FIELDS = ["email", "password", "full_name", "username"] as const;
const LOGIN_FIELDS = ["email", "password"] as const;

const emailField = z.string().trim().toLowerCase().pipe(z.email());

const signupSchema = z.strictObject({
  email: emailField,
  password: z.string().min(8),
  full_name: z.string().min(1),
  username: z.string().min(1),
  bio: z.string().nullable().default(null),
  profile_picture_url: z.string().trim().pipe(z.url()).nullable().default(null),
});

const loginSchema = z.strictObject({
  email: emailField,
  password: z.string().min(1),
});

export function validateSignup(body: unknown): SignupInput {
  return validate(signupSchema, body, SIGNUP_FIELDS, "auth");
}

export function validateLogin(body: unknown): LoginInput {
  return validate(loginSchema, body, LOGIN_FIELDS, "auth");
}

export function validateRefreshToken(value: unknown): string {
  const result = z.string().min(1).safeParse(value);

  if (!result.success) {
    throw new AppError(
      "Unauthorized",
      401,
      "Missing or invalid refresh token",
      "auth",
    );
  }

  return result.data;
}

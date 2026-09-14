import { z } from "zod";
import { AppError } from "@/lib/errors";
import type { LoginInput, SignupInput } from "@/types/auth.types";

const SIGNUP_FIELDS = ["email", "password", "full_name", "username"] as const;
const LOGIN_FIELDS = ["email", "password"] as const;

const emailField = z.string().trim().toLowerCase().pipe(z.email());

const signupSchema = z.strictObject({
  email: emailField,
  password: z.string().min(8),
  full_name: z.string().min(1),
  username: z.string().min(1),
});

const loginSchema = z.strictObject({
  email: emailField,
  password: z.string().min(1),
});

function formatValidationError(error: z.ZodError, body: unknown): string {
  const missing: string[] = [];
  const invalid: string[] = [];
  const unrecognized: string[] = [];

  const record =
    typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : undefined;

  for (const issue of error.issues) {
    if (issue.code === "unrecognized_keys") {
      unrecognized.push(...issue.keys);
      continue;
    }

    const field = issue.path.join(".") || "body";
    const isMissing =
      issue.code === "invalid_type" && (!record || !(field in record));

    if (isMissing) {
      missing.push(field);
    } else {
      invalid.push(`${field} (${issue.message})`);
    }
  }

  const parts: string[] = [];
  if (missing.length > 0) {
    parts.push(
      `Missing required fields: ${missing.join(", ")}. Please provide them.`,
    );
  }
  if (invalid.length > 0) {
    parts.push(`Invalid fields: ${invalid.join(", ")}.`);
  }
  if (unrecognized.length > 0) {
    parts.push(`Unrecognized fields: ${unrecognized.join(", ")}.`);
  }

  return parts.join(" ") || "Validation failed";
}

function validate<S extends z.ZodType>(
  schema: S,
  body: unknown,
  fields: readonly string[],
): z.infer<S> {
  if (body === undefined || body === null) {
    throw new AppError(
      "Unprocessable Entity",
      422,
      `Missing request body. Please provide: ${fields.join(", ")}.`,
      "auth",
    );
  }

  const result = schema.safeParse(body);

  if (!result.success) {
    throw new AppError(
      "Unprocessable Entity",
      422,
      formatValidationError(result.error, body),
      "auth",
    );
  }

  return result.data;
}

export function validateSignup(body: unknown): SignupInput {
  return validate(signupSchema, body, SIGNUP_FIELDS);
}

export function validateLogin(body: unknown): LoginInput {
  return validate(loginSchema, body, LOGIN_FIELDS);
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

export function validateAccessToken(value: unknown): string {
  const result = z.string().min(1).safeParse(value);

  if (!result.success) {
    throw new AppError(
      "Unauthorized",
      401,
      "Missing or invalid access token",
      "auth",
    );
  }

  return result.data;
}

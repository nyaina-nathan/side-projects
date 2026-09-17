import { z } from "zod";
import { AppError } from "@/lib/errors";

export function formatValidationError(
  error: z.ZodError,
  body: unknown,
): string {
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

export function validate<S extends z.ZodType>(
  schema: S,
  body: unknown,
  fields: readonly string[],
  origin = "validation",
): z.infer<S> {
  if (body === undefined || body === null) {
    throw new AppError(
      "Unprocessable Entity",
      422,
      `Missing request body. Please provide: ${fields.join(", ")}.`,
      origin,
    );
  }

  const result = schema.safeParse(body);

  if (!result.success) {
    throw new AppError(
      "Unprocessable Entity",
      422,
      formatValidationError(result.error, body),
      origin,
    );
  }

  return result.data;
}

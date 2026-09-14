import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { formatValidationError, validate } from "@/validators/validation";

function parseError(schema: z.ZodType, value: unknown): z.ZodError {
  const result = schema.safeParse(value);

  if (result.success) {
    throw new Error("Expected parsing to fail");
  }

  return result.error;
}

function getError(fn: () => unknown): AppError {
  try {
    fn();
  } catch (error) {
    return error as AppError;
  }

  throw new Error("Expected function to throw");
}

describe("formatValidationError", () => {
  it("lists missing fields", () => {
    const body = {};
    const error = parseError(z.strictObject({ email: z.string() }), body);

    expect(formatValidationError(error, body)).toBe(
      "Missing required fields: email. Please provide them.",
    );
  });

  it("lists invalid fields", () => {
    const body = { email: "not-an-email" };
    const error = parseError(z.strictObject({ email: z.email() }), body);

    expect(formatValidationError(error, body)).toContain("Invalid fields:");
    expect(formatValidationError(error, body)).toContain("email");
  });

  it("treats a present-but-wrong-type field as invalid, not missing", () => {
    const body = { email: 123 };
    const error = parseError(z.strictObject({ email: z.string() }), body);
    const message = formatValidationError(error, body);

    expect(message).toContain("Invalid fields: email");
    expect(message).not.toContain("Missing required fields");
  });

  it("lists unrecognized fields", () => {
    const body = { email: "dev@example.com", extra: true };
    const error = parseError(z.strictObject({ email: z.email() }), body);

    expect(formatValidationError(error, body)).toBe(
      "Unrecognized fields: extra.",
    );
  });

  it("combines missing, invalid and unrecognized fields", () => {
    const body = { email: "not-an-email", extra: true };
    const error = parseError(
      z.strictObject({ email: z.email(), password: z.string().min(8) }),
      body,
    );
    const message = formatValidationError(error, body);

    expect(message).toContain(
      "Missing required fields: password. Please provide them.",
    );
    expect(message).toContain("Invalid fields:");
    expect(message).toContain("Unrecognized fields: extra.");
  });

  it("falls back for a non-object body", () => {
    const error = parseError(z.strictObject({ email: z.string() }), 5);

    expect(formatValidationError(error, 5)).toBe(
      "Missing required fields: body. Please provide them.",
    );
  });

  it("falls back when there are no issues", () => {
    const error = { issues: [] } as unknown as z.ZodError;

    expect(formatValidationError(error, {})).toBe("Validation failed");
  });
});

describe("validate", () => {
  const schema = z.strictObject({ email: z.email() });

  it("throws when the body is undefined", () => {
    const error = getError(() => validate(schema, undefined, ["email"]));

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(422);
    expect(error.message).toBe("Missing request body. Please provide: email.");
  });

  it("throws when the body is null", () => {
    const error = getError(() => validate(schema, null, ["email"]));

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(422);
  });

  it("throws a formatted error when parsing fails", () => {
    const error = getError(() => validate(schema, { email: "bad" }, ["email"]));

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(422);
    expect(error.message).toContain("Invalid fields: email");
  });

  it("returns the parsed data on success", () => {
    expect(validate(schema, { email: "dev@example.com" }, ["email"])).toEqual({
      email: "dev@example.com",
    });
  });
});

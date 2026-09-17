import { describe, expect, it } from "vitest";
import { AppError, badRequest, conflict, forbidden, notFound } from "@/lib/errors";

describe("AppError", () => {
  it("sets name, title, status, message and origin", () => {
    const error = new AppError("Bad Request", 400, "nope", "auth");

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe("AppError");
    expect(error.title).toBe("Bad Request");
    expect(error.status).toBe(400);
    expect(error.message).toBe("nope");
    expect(error.origin).toBe("auth");
  });
});

describe("notFound", () => {
  it("builds a 404 AppError", () => {
    const error = notFound("Project not found", "projects");

    expect(error).toBeInstanceOf(AppError);
    expect(error.title).toBe("Not Found");
    expect(error.status).toBe(404);
    expect(error.message).toBe("Project not found");
    expect(error.origin).toBe("projects");
  });
});

describe("forbidden", () => {
  it("uses the default message", () => {
    const error = forbidden();

    expect(error.title).toBe("Forbidden");
    expect(error.status).toBe(403);
    expect(error.message).toBe(
      "You are not authorized to access this resource",
    );
    expect(error.origin).toBe("auth");
  });

  it("accepts a custom message", () => {
    expect(forbidden("nope").message).toBe("nope");
  });
});

describe("badRequest", () => {
  it("builds a 400 AppError", () => {
    const error = badRequest("missing field", "validation");

    expect(error).toBeInstanceOf(AppError);
    expect(error.title).toBe("Bad Request");
    expect(error.status).toBe(400);
    expect(error.message).toBe("missing field");
    expect(error.origin).toBe("validation");
  });
});

describe("conflict", () => {
  it("builds a 409 AppError", () => {
    const error = conflict("duplicate", "projects");

    expect(error).toBeInstanceOf(AppError);
    expect(error.title).toBe("Conflict");
    expect(error.status).toBe(409);
    expect(error.message).toBe("duplicate");
    expect(error.origin).toBe("projects");
  });
});

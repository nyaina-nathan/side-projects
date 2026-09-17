export class AppError extends Error {
  readonly title: string;
  readonly status: number;
  readonly origin: string;

  constructor(title: string, status: number, message: string, origin: string) {
    super(message);
    this.name = "AppError";
    this.title = title;
    this.status = status;
    this.origin = origin;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function notFound(message: string, origin: string): AppError {
  return new AppError("Not Found", 404, message, origin);
}

export function forbidden(
  message = "You are not authorized to access this resource",
): AppError {
  return new AppError("Forbidden", 403, message, "auth");
}

export function badRequest(message: string, origin: string): AppError {
  return new AppError("Bad Request", 400, message, origin);
}

export function conflict(message: string, origin: string): AppError {
  return new AppError("Conflict", 409, message, origin);
}


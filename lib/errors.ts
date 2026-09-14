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

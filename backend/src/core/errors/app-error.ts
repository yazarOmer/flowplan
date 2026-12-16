export class AppError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    details?: unknown,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

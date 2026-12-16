import type { ErrorRequestHandler } from "express";
import { AppError } from "@core/errors/app-error";

function isJsonParseError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    error.type === "entity.parse.failed"
  );
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  _next,
) => {
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      console.error(error);
    }
    res.status(error.statusCode).json({
      message: error.message,
      ...(error.details !== undefined && { details: error.details }),
    });
    return;
  }

  if (isJsonParseError(error)) {
    res.status(400).json({ message: "İstek gövdesi geçerli bir JSON değil" });
    return;
  }

  console.error(error);
  res.status(500).json({ message: "Beklenmeyen bir hata oluştu" });
};

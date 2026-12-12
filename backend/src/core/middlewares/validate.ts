import type { RequestHandler } from "express";
import type { z } from "zod";
import { AppError } from "@core/errors/app-error";

interface RequestSchemas {
  body?: z.ZodType;
  params?: z.ZodType;
}

function formatIssues(error: z.ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, _res, next) => {
    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        throw new AppError(
          "Geçersiz URL parametresi",
          400,
          formatIssues(result.error),
        );
      }
      req.params = result.data as typeof req.params;
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        throw new AppError(
          "Geçersiz istek gövdesi",
          400,
          formatIssues(result.error),
        );
      }
      req.body = result.data;
    }

    next();
  };
}

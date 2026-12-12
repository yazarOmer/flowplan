import type { RequestHandler } from "express";
import { AppError } from "@core/errors/app-error";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(`${req.method} ${req.path} bulunamadı`, 404));
};

import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import type { Auth } from "@config/auth";
import { AppError } from "@core/errors/app-error";

export function createAuthenticateMiddleware(auth: Auth): RequestHandler {
  return async (req, _res, next) => {
    const result = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!result) {
      throw new AppError("Bu işlem için oturum açmanız gerekiyor", 401);
    }

    req.user = result.user;
    req.session = result.session;
    next();
  };
}

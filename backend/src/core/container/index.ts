import { auth } from "@config/auth";
import { createAuthenticateMiddleware } from "@core/middlewares/authenticate";

export const authenticate = createAuthenticateMiddleware(auth);

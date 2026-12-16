import express, { type Express } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "@config/auth";
import { errorHandler } from "@core/middlewares/error-handler";
import { notFoundHandler } from "@core/middlewares/not-found";
import { healthRoutes } from "@modules/health/health.routes";
import { organizationRoutes } from "@modules/organization/organization.routes";
import { userRoutes } from "@modules/user/user.routes";
import { sessionRoutes } from "@modules/session/session.routes";
import {
  invitationRoutes,
  organizationInvitationRoutes,
} from "@modules/invitation/invitation.routes";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");

  app.all("/api/auth/*splat", toNodeHandler(auth));

  app.use(express.json());

  app.use("/health", healthRoutes);
  app.use("/api/users/me/sessions", sessionRoutes);
  app.use("/api/users", userRoutes);
  app.use(
    "/api/organizations/:organizationId/invitations",
    organizationInvitationRoutes,
  );
  app.use("/api/organizations", organizationRoutes);
  app.use("/api/invitations", invitationRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

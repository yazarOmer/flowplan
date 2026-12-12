import express, { type Express } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "@config/auth";
import { healthRouter } from "@modules/health/health.routes";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");

  app.all("/api/auth/*splat", toNodeHandler(auth));

  app.use(express.json());

  app.use("/health", healthRouter);

  return app;
}

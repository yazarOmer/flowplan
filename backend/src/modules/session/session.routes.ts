import { Router } from "express";
import { authenticate, sessionService } from "@core/container";
import { validate } from "@core/middlewares/validate";
import { SessionController } from "./session.controller";
import { sessionParamsSchema } from "./session.dto";

const router = Router();
const controller = new SessionController(sessionService);

router.use(authenticate);

router.get("/", controller.list);
router.delete("/", controller.revokeOthers);
router.delete(
  "/:sessionId",
  validate({ params: sessionParamsSchema }),
  controller.revoke,
);

export { router as sessionRoutes };

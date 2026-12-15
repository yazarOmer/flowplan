import { Router } from "express";
import { authenticate, userService } from "@core/container";
import { validate } from "@core/middlewares/validate";
import { UserController } from "./user.controller";
import { updateProfileSchema } from "./user.dto";

const router = Router();
const controller = new UserController(userService);

router.use(authenticate);

router.get("/me", controller.getProfile);
router.patch(
  "/me",
  validate({ body: updateProfileSchema }),
  controller.updateProfile,
);

export { router as userRoutes };

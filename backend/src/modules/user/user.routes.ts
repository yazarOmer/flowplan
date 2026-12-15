import { Router } from "express";
import { authenticate, userService } from "@core/container";
import { validate } from "@core/middlewares/validate";
import { UserController } from "./user.controller";
import { deleteAccountSchema, updateProfileSchema } from "./user.dto";

const router = Router();
const controller = new UserController(userService);

router.use(authenticate);

router.get("/me", controller.getProfile);

router.patch(
  "/me",
  validate({ body: updateProfileSchema }),
  controller.updateProfile,
);

router.post(
  "/me/delete",
  validate({ body: deleteAccountSchema }),
  controller.deleteAccount,
);

export { router as userRoutes };

import { Router } from "express";
import { authenticate } from "@core/container";

const router = Router();

router.get("/me", authenticate, (req, res) => {
  res.status(200).json({ user: req.user });
});

export { router as userRoutes };

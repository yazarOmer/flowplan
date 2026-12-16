import { Router } from "express";
import {
  authenticate,
  authorizeOrganization,
  invitationService,
} from "@core/container";
import { validate } from "@core/middlewares/validate";
import { OrganizationPolicy } from "@core/policies/organization.policy";
import { organizationParamsSchema } from "@modules/organization/organization.dto";
import { InvitationController } from "./invitation.controller";
import {
  createInvitationSchema,
  invitationParamsSchema,
  invitationTokenSchema,
} from "./invitation.dto";

const controller = new InvitationController(invitationService);

// mergeParams, app.ts'teki adreste bulunan :organizationId'yi okumayı sağlar
const organizationRouter = Router({ mergeParams: true });

organizationRouter.use(authenticate);

organizationRouter.post(
  "/",
  validate({ params: organizationParamsSchema, body: createInvitationSchema }),
  authorizeOrganization(OrganizationPolicy.canManageInvitations),
  controller.create,
);
organizationRouter.get(
  "/",
  validate({ params: organizationParamsSchema }),
  authorizeOrganization(OrganizationPolicy.canManageInvitations),
  controller.list,
);
organizationRouter.delete(
  "/:invitationId",
  validate({ params: invitationParamsSchema }),
  authorizeOrganization(OrganizationPolicy.canManageInvitations),
  controller.cancel,
);

const router = Router();

router.post(
  "/preview",
  validate({ body: invitationTokenSchema }),
  controller.preview,
);
router.post(
  "/accept",
  authenticate,
  validate({ body: invitationTokenSchema }),
  controller.accept,
);

export {
  organizationRouter as organizationInvitationRoutes,
  router as invitationRoutes,
};

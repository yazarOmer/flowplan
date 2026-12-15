import { Router } from "express";
import {
  authenticate,
  authorizeOrganization,
  organizationService,
} from "@core/container";
import { validate } from "@core/middlewares/validate";
import { OrganizationPolicy } from "@core/policies/organization.policy";
import { OrganizationController } from "./organization.controller";
import {
  changeMemberRoleSchema,
  createOrganizationSchema,
  organizationMemberParamsSchema,
  organizationParamsSchema,
  transferOwnershipSchema,
  updateOrganizationSchema,
} from "./organization.dto";

const router = Router();
const controller = new OrganizationController(organizationService);

router.use(authenticate);

router.post(
  "/",
  validate({ body: createOrganizationSchema }),
  controller.create,
);
router.get("/", controller.list);

router.get(
  "/:organizationId",
  validate({ params: organizationParamsSchema }),
  authorizeOrganization(),
  controller.get,
);
router.patch(
  "/:organizationId",
  validate({
    params: organizationParamsSchema,
    body: updateOrganizationSchema,
  }),
  authorizeOrganization(OrganizationPolicy.canUpdateOrganization),
  controller.update,
);
router.delete(
  "/:organizationId",
  validate({ params: organizationParamsSchema }),
  authorizeOrganization(OrganizationPolicy.canDeleteOrganization),
  controller.delete,
);

router.get(
  "/:organizationId/members",
  validate({ params: organizationParamsSchema }),
  authorizeOrganization(),
  controller.listMembers,
);
// "/members/:userId"den önce gelmeli, yoksa "me" bir kullanıcı kimliği sanılır
router.delete(
  "/:organizationId/members/me",
  validate({ params: organizationParamsSchema }),
  authorizeOrganization(),
  controller.leave,
);
router.patch(
  "/:organizationId/members/:userId",
  validate({
    params: organizationMemberParamsSchema,
    body: changeMemberRoleSchema,
  }),
  authorizeOrganization(),
  controller.changeMemberRole,
);
router.delete(
  "/:organizationId/members/:userId",
  validate({ params: organizationMemberParamsSchema }),
  authorizeOrganization(),
  controller.removeMember,
);
router.post(
  "/:organizationId/transfer-ownership",
  validate({ params: organizationParamsSchema, body: transferOwnershipSchema }),
  authorizeOrganization(),
  controller.transferOwnership,
);

export { router as organizationRoutes };

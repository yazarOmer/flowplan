import type { NextFunction, Request, Response } from "express";
import { AppError } from "@core/errors/app-error";
import type { OrganizationRole } from "@generated/enums";
import type { IOrganizationRepository } from "@shared/interfaces/organization.repository.interface";

type RoleCheck = (role: OrganizationRole) => boolean;

const anyMember: RoleCheck = () => true;

export function createAuthorizeOrganizationMiddleware(
  organizations: Pick<IOrganizationRepository, "findMembership">,
) {
  return function authorizeOrganization(isAllowed: RoleCheck = anyMember) {
    return async function authorize(
      req: Request,
      _res: Response,
      next: NextFunction,
    ): Promise<void> {
      if (!req.user) {
        throw new Error(
          "authorizeOrganization, authenticate'ten sonra gelmeli",
        );
      }

      const membership = await organizations.findMembership(
        req.params.organizationId as string,
        req.user.id,
      );

      if (!membership) {
        throw new AppError("Organizasyon bulunamadı", 404);
      }

      if (!isAllowed(membership.role)) {
        throw new AppError("Bu işlem için yetkiniz yok", 403);
      }

      req.organizationMembership = membership;
      next();
    };
  };
}

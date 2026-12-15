import type { Request } from "express";
import { AppError } from "@core/errors/app-error";
import { createAuthorizeOrganizationMiddleware } from "@core/middlewares/authorize-organization";
import { OrganizationPolicy } from "@core/policies/organization.policy";
import type { OrganizationRole } from "@generated/enums";
import {
  asResponse,
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../../../helpers/express-mocks";

const ORGANIZATION_ID = "org-1";
const USER = { id: "user-1" } as NonNullable<Request["user"]>;

function setup(role: OrganizationRole | null) {
  const membership = role && {
    organizationId: ORGANIZATION_ID,
    userId: USER.id,
    role,
  };
  const findMembership = jest.fn().mockResolvedValue(membership);
  const req = createMockRequest({
    user: USER,
    params: { organizationId: ORGANIZATION_ID },
  });

  return {
    authorizeOrganization: createAuthorizeOrganizationMiddleware({
      findMembership,
    }),
    findMembership,
    membership,
    req,
    res: asResponse(createMockResponse()),
    next: createMockNext(),
  };
}

describe("authorizeOrganization middleware", () => {
  it("kural verilmezse her üyeyi geçirir ve üyeliği isteğe ekler", async () => {
    const {
      authorizeOrganization,
      findMembership,
      membership,
      req,
      res,
      next,
    } = setup("MEMBER");

    await authorizeOrganization()(req, res, next);

    expect(findMembership).toHaveBeenCalledWith(ORGANIZATION_ID, USER.id);
    expect(req.organizationMembership).toEqual(membership);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it("rol kuralı sağlıyorsa geçirir", async () => {
    const { authorizeOrganization, req, res, next } = setup("OWNER");

    await authorizeOrganization(OrganizationPolicy.canUpdateOrganization)(
      req,
      res,
      next,
    );

    expect(next).toHaveBeenCalledTimes(1);
  });

  it("rol kuralı sağlamıyorsa 403 fırlatır ve next'i çağırmaz", async () => {
    const { authorizeOrganization, req, res, next } = setup("ADMIN");

    const promise = authorizeOrganization(
      OrganizationPolicy.canUpdateOrganization,
    )(req, res, next);

    await expect(promise).rejects.toMatchObject({ statusCode: 403 });
    expect(next).not.toHaveBeenCalled();
    expect(req.organizationMembership).toBeUndefined();
  });

  it("üye olmayana 404 fırlatır ve next'i çağırmaz", async () => {
    const { authorizeOrganization, req, res, next } = setup(null);

    const promise = authorizeOrganization()(req, res, next);

    await expect(promise).rejects.toMatchObject({ statusCode: 404 });
    expect(next).not.toHaveBeenCalled();
  });

  it("authenticate çalışmamışsa programlama hatası fırlatır", async () => {
    const { authorizeOrganization, findMembership, req, res, next } =
      setup("OWNER");
    req.user = undefined;

    const promise = authorizeOrganization()(req, res, next);

    await expect(promise).rejects.toThrow("authenticate");
    await expect(promise).rejects.not.toBeInstanceOf(AppError);
    expect(findMembership).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });
});

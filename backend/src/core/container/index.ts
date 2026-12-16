import { auth } from "@config/auth";
import { db } from "@config/db";
import { createAuthenticateMiddleware } from "@core/middlewares/authenticate";
import { createAuthorizeOrganizationMiddleware } from "@core/middlewares/authorize-organization";
import { PrismaOrganizationRepository } from "@modules/organization/organization.repository";
import { OrganizationService } from "@modules/organization/organization.service";
import { PrismaUserRepository } from "@modules/user/user.repository";
import { UserService } from "@modules/user/user.service";
import { PrismaSessionRepository } from "@modules/session/session.repository";
import { SessionService } from "@modules/session/session.service";
import { emailSender } from "@config/email";
import { env } from "@config/env";
import { PrismaInvitationRepository } from "@modules/invitation/invitation.repository";
import { InvitationService } from "@modules/invitation/invitation.service";

const organizationRepository = new PrismaOrganizationRepository(db);
const invitationRepository = new PrismaInvitationRepository(db);
const sessionRepository = new PrismaSessionRepository(db);
const userRepository = new PrismaUserRepository(db);

export const authenticate = createAuthenticateMiddleware(auth);
export const authorizeOrganization = createAuthorizeOrganizationMiddleware(
  organizationRepository,
);

export const organizationService = new OrganizationService(
  organizationRepository,
);

export const userService = new UserService(userRepository, async (input) => {
  const { password } = await auth.$context;
  return password.verify(input);
});

export const sessionService = new SessionService(sessionRepository);

export const invitationService = new InvitationService(
  invitationRepository,
  organizationRepository,
  emailSender,
  env.FRONTEND_URL,
);

import type { Auth } from "@config/auth";
import type { OrganizationMembership } from "@shared/interfaces/organization.repository.interface";

type AuthSession = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>;

declare global {
  namespace Express {
    interface Request {
      user?: AuthSession["user"];
      session?: AuthSession["session"];
      organizationMembership?: OrganizationMembership;
    }
  }
}

export {};

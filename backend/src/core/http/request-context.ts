import type { Request } from "express";

export function getUser(req: Request) {
  if (!req.user) {
    throw new Error("Bu route'ta authenticate middleware'i eksik");
  }

  return req.user;
}

export function getSession(req: Request) {
  if (!req.session) {
    throw new Error("Bu route'ta authenticate middleware'i eksik");
  }

  return req.session;
}

export function getOrganizationMembership(req: Request) {
  if (!req.organizationMembership) {
    throw new Error("Bu route'ta authorizeOrganization middleware'i eksik");
  }

  return req.organizationMembership;
}

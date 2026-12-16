import { OrganizationPolicy } from "@core/policies/organization.policy";
import type { OrganizationRole } from "@generated/enums";

type SingleRoleCase = [actor: OrganizationRole, expected: boolean];
type TwoRoleCase = [
  actor: OrganizationRole,
  target: OrganizationRole,
  expected: boolean,
];

describe("OrganizationPolicy", () => {
  describe("canUpdateOrganization", () => {
    it.each<SingleRoleCase>([
      ["OWNER", true],
      ["ADMIN", false],
      ["MEMBER", false],
    ])("%s → %s", (actor, expected) => {
      expect(OrganizationPolicy.canUpdateOrganization(actor)).toBe(expected);
    });
  });

  describe("canDeleteOrganization", () => {
    it.each<SingleRoleCase>([
      ["OWNER", true],
      ["ADMIN", false],
      ["MEMBER", false],
    ])("%s → %s", (actor, expected) => {
      expect(OrganizationPolicy.canDeleteOrganization(actor)).toBe(expected);
    });
  });

  describe("canLeaveOrganization", () => {
    it.each<SingleRoleCase>([
      ["OWNER", false],
      ["ADMIN", true],
      ["MEMBER", true],
    ])("%s → %s", (actor, expected) => {
      expect(OrganizationPolicy.canLeaveOrganization(actor)).toBe(expected);
    });
  });

  describe("canManageInvitations", () => {
    it.each<SingleRoleCase>([
      ["OWNER", true],
      ["ADMIN", true],
      ["MEMBER", false],
    ])("%s → %s", (actor, expected) => {
      expect(OrganizationPolicy.canManageInvitations(actor)).toBe(expected);
    });
  });

  describe("canInvite", () => {
    it.each<TwoRoleCase>([
      ["OWNER", "OWNER", false],
      ["OWNER", "ADMIN", true],
      ["OWNER", "MEMBER", true],
      ["ADMIN", "OWNER", false],
      ["ADMIN", "ADMIN", false],
      ["ADMIN", "MEMBER", true],
      ["MEMBER", "OWNER", false],
      ["MEMBER", "ADMIN", false],
      ["MEMBER", "MEMBER", false],
    ])("%s, davet rolü %s → %s", (actor, invited, expected) => {
      expect(OrganizationPolicy.canInvite(actor, invited)).toBe(expected);
    });
  });

  describe("canChangeMemberRole", () => {
    it.each<TwoRoleCase>([
      ["OWNER", "OWNER", false],
      ["OWNER", "ADMIN", true],
      ["OWNER", "MEMBER", true],
      ["ADMIN", "OWNER", false],
      ["ADMIN", "ADMIN", false],
      ["ADMIN", "MEMBER", false],
      ["MEMBER", "OWNER", false],
      ["MEMBER", "ADMIN", false],
      ["MEMBER", "MEMBER", false],
    ])("%s, hedef %s → %s", (actor, target, expected) => {
      expect(OrganizationPolicy.canChangeMemberRole(actor, target)).toBe(
        expected,
      );
    });
  });

  describe("canTransferOwnership", () => {
    it.each<TwoRoleCase>([
      ["OWNER", "OWNER", false],
      ["OWNER", "ADMIN", true],
      ["OWNER", "MEMBER", false],
      ["ADMIN", "OWNER", false],
      ["ADMIN", "ADMIN", false],
      ["ADMIN", "MEMBER", false],
      ["MEMBER", "OWNER", false],
      ["MEMBER", "ADMIN", false],
      ["MEMBER", "MEMBER", false],
    ])("%s, hedef %s → %s", (actor, target, expected) => {
      expect(OrganizationPolicy.canTransferOwnership(actor, target)).toBe(
        expected,
      );
    });
  });

  describe("canRemoveMember", () => {
    it.each<TwoRoleCase>([
      ["OWNER", "OWNER", false],
      ["OWNER", "ADMIN", true],
      ["OWNER", "MEMBER", true],
      ["ADMIN", "OWNER", false],
      ["ADMIN", "ADMIN", false],
      ["ADMIN", "MEMBER", true],
      ["MEMBER", "OWNER", false],
      ["MEMBER", "ADMIN", false],
      ["MEMBER", "MEMBER", false],
    ])("%s, hedef %s → %s", (actor, target, expected) => {
      expect(OrganizationPolicy.canRemoveMember(actor, target)).toBe(expected);
    });
  });
});

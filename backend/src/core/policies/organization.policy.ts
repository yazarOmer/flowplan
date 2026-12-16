import { OrganizationRole } from "@generated/enums";

export class OrganizationPolicy {
  static canUpdateOrganization(actorRole: OrganizationRole): boolean {
    return actorRole === OrganizationRole.OWNER;
  }

  static canDeleteOrganization(actorRole: OrganizationRole): boolean {
    return actorRole === OrganizationRole.OWNER;
  }

  static canLeaveOrganization(actorRole: OrganizationRole): boolean {
    return actorRole !== OrganizationRole.OWNER;
  }

  static canChangeMemberRole(
    actorRole: OrganizationRole,
    targetRole: OrganizationRole,
  ): boolean {
    return (
      actorRole === OrganizationRole.OWNER &&
      targetRole !== OrganizationRole.OWNER
    );
  }

  static canTransferOwnership(
    actorRole: OrganizationRole,
    targetRole: OrganizationRole,
  ): boolean {
    return (
      actorRole === OrganizationRole.OWNER &&
      targetRole === OrganizationRole.ADMIN
    );
  }

  static canRemoveMember(
    actorRole: OrganizationRole,
    targetRole: OrganizationRole,
  ): boolean {
    switch (actorRole) {
      case OrganizationRole.OWNER:
        return targetRole !== OrganizationRole.OWNER;
      case OrganizationRole.ADMIN:
        return targetRole === OrganizationRole.MEMBER;
      case OrganizationRole.MEMBER:
        return false;
    }
  }

  static canManageInvitations(actorRole: OrganizationRole): boolean {
    return actorRole !== OrganizationRole.MEMBER;
  }

  static canInvite(
    actorRole: OrganizationRole,
    invitedRole: OrganizationRole,
  ): boolean {
    switch (actorRole) {
      case OrganizationRole.OWNER:
        return invitedRole !== OrganizationRole.OWNER;
      case OrganizationRole.ADMIN:
        return invitedRole === OrganizationRole.MEMBER;
      case OrganizationRole.MEMBER:
        return false;
    }
  }
}

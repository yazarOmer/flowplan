import type { OrganizationRole } from "@generated/enums";

export interface Organization {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganizationWithRole extends Organization {
  role: OrganizationRole;
}

export interface OrganizationMembership {
  organizationId: string;
  userId: string;
  role: OrganizationRole;
}

export interface OrganizationMemberDetails {
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: OrganizationRole;
  joinedAt: Date;
}

export type AssignableOrganizationRole = Exclude<OrganizationRole, "OWNER">;

export interface IOrganizationRepository {
  createWithOwner(data: {
    name: string;
    ownerId: string;
  }): Promise<Organization>;
  findById(id: string): Promise<Organization | null>;
  findAllByUserId(userId: string): Promise<OrganizationWithRole[]>;
  update(id: string, data: { name: string }): Promise<Organization>;
  delete(id: string): Promise<void>;

  findMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMembership | null>;
  findMembers(organizationId: string): Promise<OrganizationMemberDetails[]>;

  /** Üyelik okunduğundan beri değiştiyse yazmaz ve `false` döner. */
  updateMemberRole(
    membership: OrganizationMembership,
    newRole: AssignableOrganizationRole,
  ): Promise<boolean>;

  /** Üyelik okunduğundan beri değiştiyse silmez ve `false` döner. */
  removeMember(membership: OrganizationMembership): Promise<boolean>;

  /**
   * Eski sahibi ADMIN, yeni sahibi OWNER yapar. Üyeliklerden biri okunduğundan
   * beri değiştiyse ikisini de değiştirmez ve `false` döner.
   */
  transferOwnership(
    currentOwner: OrganizationMembership,
    newOwner: OrganizationMembership,
  ): Promise<boolean>;
}

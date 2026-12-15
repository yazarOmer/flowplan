import type { PrismaClient } from "@generated/client";
import { OrganizationRole } from "@generated/enums";
import type {
  AssignableOrganizationRole,
  IOrganizationRepository,
  Organization,
  OrganizationMemberDetails,
  OrganizationMembership,
  OrganizationWithRole,
} from "@shared/interfaces/organization.repository.interface";

export class PrismaOrganizationRepository implements IOrganizationRepository {
  constructor(private readonly db: PrismaClient) {}

  async createWithOwner(data: {
    name: string;
    ownerId: string;
  }): Promise<Organization> {
    return this.db.organization.create({
      data: {
        name: data.name,
        members: {
          create: { userId: data.ownerId, role: OrganizationRole.OWNER },
        },
      },
    });
  }

  async findById(id: string): Promise<Organization | null> {
    return this.db.organization.findUnique({ where: { id } });
  }

  async findAllByUserId(userId: string): Promise<OrganizationWithRole[]> {
    const memberships = await this.db.organizationMember.findMany({
      where: { userId },
      select: { role: true, organization: true },
      orderBy: { createdAt: "asc" },
    });

    return memberships.map(({ role, organization }) => ({
      ...organization,
      role,
    }));
  }

  async update(id: string, data: { name: string }): Promise<Organization> {
    return this.db.organization.update({
      where: { id },
      data: { name: data.name },
    });
  }

  async delete(id: string): Promise<void> {
    await this.db.organization.delete({ where: { id } });
  }

  async findMembership(
    organizationId: string,
    userId: string,
  ): Promise<OrganizationMembership | null> {
    return this.db.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
      select: { organizationId: true, userId: true, role: true },
    });
  }

  async findMembers(
    organizationId: string,
  ): Promise<OrganizationMemberDetails[]> {
    const members = await this.db.organizationMember.findMany({
      where: { organizationId },
      select: {
        userId: true,
        role: true,
        createdAt: true,
        user: { select: { name: true, email: true, image: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return members.map(({ userId, role, createdAt, user }) => ({
      userId,
      name: user.name,
      email: user.email,
      image: user.image,
      role,
      joinedAt: createdAt,
    }));
  }

  async updateMemberRole(
    { organizationId, userId, role }: OrganizationMembership,
    newRole: AssignableOrganizationRole,
  ): Promise<boolean> {
    const { count } = await this.db.organizationMember.updateMany({
      where: { organizationId, userId, role },
      data: { role: newRole },
    });

    return count === 1;
  }

  async removeMember({
    organizationId,
    userId,
    role,
  }: OrganizationMembership): Promise<boolean> {
    const { count } = await this.db.organizationMember.deleteMany({
      where: { organizationId, userId, role },
    });

    return count === 1;
  }
}

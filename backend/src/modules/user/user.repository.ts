import type { PrismaClient } from "@generated/client";
import type {
  IUserRepository,
  UpdateUserProfileData,
  UserProfile,
} from "@shared/interfaces/user.repository.interface";
import { OrganizationRole } from "@generated/enums";

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly db: PrismaClient) {}

  async updateProfile(
    id: string,
    { name, timezone }: UpdateUserProfileData,
  ): Promise<UserProfile> {
    return this.db.user.update({
      where: { id },
      data: { name, timezone },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        timezone: true,
      },
    });
  }

  async findPasswordHash(id: string): Promise<string | null> {
    const account = await this.db.account.findFirst({
      where: { userId: id, providerId: "credential" },
      select: { password: true },
    });

    return account?.password ?? null;
  }

  async deleteUnlessOwner(id: string): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      // Kilitler, bu sırada organizasyon kurulmasını veya devralınmasını bekletir
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`;
      const memberships = await tx.$queryRaw<{ role: OrganizationRole }[]>`
        SELECT "role" FROM "OrganizationMember" WHERE "userId" = ${id} FOR UPDATE
      `;

      if (memberships.some(({ role }) => role === OrganizationRole.OWNER)) {
        return false;
      }

      await tx.user.delete({ where: { id } });
      return true;
    });
  }
}

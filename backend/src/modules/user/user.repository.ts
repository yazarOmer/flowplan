import type { PrismaClient } from "@generated/client";
import type {
  IUserRepository,
  UpdateUserProfileData,
  UserProfile,
} from "@shared/interfaces/user.repository.interface";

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
}

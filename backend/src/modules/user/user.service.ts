import type {
  IUserRepository,
  UpdateUserProfileData,
  UserProfile,
} from "@shared/interfaces/user.repository.interface";

export class UserService {
  constructor(private readonly users: IUserRepository) {}

  async updateProfile(
    userId: string,
    data: UpdateUserProfileData,
  ): Promise<UserProfile> {
    return this.users.updateProfile(userId, data);
  }
}

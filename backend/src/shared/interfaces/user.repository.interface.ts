export interface UserProfile {
  id: string;
  name: string;
  email: string;
  image: string | null;
  timezone: string;
}

export interface UpdateUserProfileData {
  name?: string;
  timezone?: string;
}

export interface IUserRepository {
  updateProfile(id: string, data: UpdateUserProfileData): Promise<UserProfile>;
}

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

  /** Kullanıcının şifresi yoksa (Google/GitHub ile giriş) `null` döner. */
  findPasswordHash(id: string): Promise<string | null>;

  /** Kullanıcı bir organizasyonun OWNER'ı ise silmez ve `false` döner. */
  deleteUnlessOwner(id: string): Promise<boolean>;
}

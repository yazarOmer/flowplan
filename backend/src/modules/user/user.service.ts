import { AppError } from "@core/errors/app-error";
import type {
  IUserRepository,
  UpdateUserProfileData,
  UserProfile,
} from "@shared/interfaces/user.repository.interface";

const RECENT_SIGN_IN_MS = 15 * 60 * 1000;

export type VerifyPassword = (input: {
  hash: string;
  password: string;
}) => Promise<boolean>;

interface DeleteAccountInput {
  userId: string;
  signedInAt: Date;
  password?: string;
}

export class UserService {
  constructor(
    private readonly users: IUserRepository,
    private readonly verifyPassword: VerifyPassword,
  ) {}

  async updateProfile(
    userId: string,
    data: UpdateUserProfileData,
  ): Promise<UserProfile> {
    return this.users.updateProfile(userId, data);
  }

  async deleteAccount(input: DeleteAccountInput): Promise<void> {
    await this.confirmIdentity(input);

    const deleted = await this.users.deleteUnlessOwner(input.userId);

    if (!deleted) {
      throw new AppError(
        "Hesabınızı silmeden önce sahibi olduğunuz organizasyonları devretmeniz veya silmeniz gerekiyor",
        409,
      );
    }
  }

  private async confirmIdentity({
    userId,
    signedInAt,
    password,
  }: DeleteAccountInput): Promise<void> {
    const hash = await this.users.findPasswordHash(userId);

    if (hash === null) {
      if (Date.now() - signedInAt.getTime() > RECENT_SIGN_IN_MS) {
        throw new AppError(
          "Güvenliğiniz için çıkış yapıp yeniden giriş yapın, ardından tekrar deneyin",
          403,
        );
      }
      return;
    }

    if (!password) {
      throw invalidPassword("Şifre zorunlu");
    }

    if (!(await this.verifyPassword({ hash, password }))) {
      throw invalidPassword("Şifre hatalı");
    }
  }
}

function invalidPassword(message: string): AppError {
  return new AppError(message, 400, [{ path: "password", message }]);
}

import { UserService } from "@modules/user/user.service";
import type { IUserRepository } from "@shared/interfaces/user.repository.interface";

const MINUTE = 60 * 1000;

function setup({ hash }: { hash: string | null }) {
  const repository = {
    updateProfile: jest.fn(),
    findPasswordHash: jest.fn().mockResolvedValue(hash),
    deleteUnlessOwner: jest.fn().mockResolvedValue(true),
  } satisfies jest.Mocked<IUserRepository>;
  const verifyPassword = jest.fn();

  return {
    repository,
    verifyPassword,
    service: new UserService(repository, verifyPassword),
  };
}

function signedIn(minutesAgo: number) {
  return {
    userId: "user-1",
    signedInAt: new Date(Date.now() - minutesAgo * MINUTE),
  };
}

describe("UserService.deleteAccount", () => {
  describe("şifresi olan kullanıcı", () => {
    it("şifre doğruysa hesabı siler", async () => {
      const { repository, verifyPassword, service } = setup({ hash: "hash" });
      verifyPassword.mockResolvedValue(true);

      await service.deleteAccount({ ...signedIn(0), password: "dogru" });

      expect(verifyPassword).toHaveBeenCalledWith({
        hash: "hash",
        password: "dogru",
      });
      expect(repository.deleteUnlessOwner).toHaveBeenCalledWith("user-1");
    });

    it("yeni giriş yapmış olsa bile şifresiz silemez", async () => {
      const { repository, service } = setup({ hash: "hash" });

      await expect(service.deleteAccount(signedIn(0))).rejects.toMatchObject({
        statusCode: 400,
        message: "Şifre zorunlu",
      });
      expect(repository.deleteUnlessOwner).not.toHaveBeenCalled();
    });

    it("şifre hatalıysa 400 fırlatır ve silmez", async () => {
      const { repository, verifyPassword, service } = setup({ hash: "hash" });
      verifyPassword.mockResolvedValue(false);

      await expect(
        service.deleteAccount({ ...signedIn(0), password: "yanlis" }),
      ).rejects.toMatchObject({
        statusCode: 400,
        details: [{ path: "password", message: "Şifre hatalı" }],
      });
      expect(repository.deleteUnlessOwner).not.toHaveBeenCalled();
    });
  });

  describe("şifresi olmayan kullanıcı (Google/GitHub)", () => {
    it("son 15 dakikada giriş yaptıysa hesabı siler", async () => {
      const { repository, service } = setup({ hash: null });

      await service.deleteAccount(signedIn(14));

      expect(repository.deleteUnlessOwner).toHaveBeenCalledWith("user-1");
    });

    it("girişi daha eskiyse 403 fırlatır ve silmez", async () => {
      const { repository, service } = setup({ hash: null });

      await expect(service.deleteAccount(signedIn(16))).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(repository.deleteUnlessOwner).not.toHaveBeenCalled();
    });
  });

  it("kullanıcı bir organizasyonun sahibiyse 409 fırlatır", async () => {
    const { repository, service } = setup({ hash: null });
    repository.deleteUnlessOwner.mockResolvedValue(false);

    await expect(service.deleteAccount(signedIn(0))).rejects.toMatchObject({
      statusCode: 409,
    });
  });
});

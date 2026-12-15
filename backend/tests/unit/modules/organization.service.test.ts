import type { OrganizationRole } from "@generated/enums";
import { OrganizationService } from "@modules/organization/organization.service";
import type {
  IOrganizationRepository,
  OrganizationMembership,
} from "@shared/interfaces/organization.repository.interface";

const ORGANIZATION = {
  id: "org-1",
  name: "Acme",
  createdAt: new Date("2026-12-15"),
  updatedAt: new Date("2026-12-15"),
};

function createMembership(
  userId: string,
  role: OrganizationRole,
): OrganizationMembership {
  return { organizationId: ORGANIZATION.id, userId, role };
}

function setup() {
  const repository = {
    createWithOwner: jest.fn(),
    findById: jest.fn(),
    findAllByUserId: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    findMembership: jest.fn(),
    findMembers: jest.fn(),
    updateMemberRole: jest.fn(),
    removeMember: jest.fn(),
    transferOwnership: jest.fn(),
  } satisfies jest.Mocked<IOrganizationRepository>;

  return { repository, service: new OrganizationService(repository) };
}

const owner = createMembership("owner", "OWNER");
const admin = createMembership("admin", "ADMIN");
const member = createMembership("member", "MEMBER");

describe("OrganizationService", () => {
  describe("create", () => {
    it("organizasyonu oluşturan kişiyi OWNER yapar", async () => {
      const { repository, service } = setup();
      repository.createWithOwner.mockResolvedValue(ORGANIZATION);

      const result = await service.create("user-1", { name: "Acme" });

      expect(repository.createWithOwner).toHaveBeenCalledWith({
        name: "Acme",
        ownerId: "user-1",
      });
      expect(result).toEqual({ ...ORGANIZATION, role: "OWNER" });
    });
  });

  describe("getForMember", () => {
    it("organizasyonu isteği yapanın rolüyle döner", async () => {
      const { repository, service } = setup();
      repository.findById.mockResolvedValue(ORGANIZATION);

      await expect(service.getForMember(member)).resolves.toEqual({
        ...ORGANIZATION,
        role: "MEMBER",
      });
    });

    it("organizasyon yoksa 404 fırlatır", async () => {
      const { repository, service } = setup();
      repository.findById.mockResolvedValue(null);

      await expect(service.getForMember(member)).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });

  describe("changeMemberRole", () => {
    it("OWNER, üyenin rolünü değiştirir", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(member);
      repository.updateMemberRole.mockResolvedValue(true);

      await service.changeMemberRole(owner, member.userId, "ADMIN");

      expect(repository.findMembership).toHaveBeenCalledWith(
        ORGANIZATION.id,
        member.userId,
      );
      expect(repository.updateMemberRole).toHaveBeenCalledWith(member, "ADMIN");
    });

    it("hedef üye değilse 404 fırlatır ve yazmaz", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(null);

      await expect(
        service.changeMemberRole(owner, "yabanci", "ADMIN"),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(repository.updateMemberRole).not.toHaveBeenCalled();
    });

    it("yetki yoksa 403 fırlatır ve yazmaz", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(member);

      await expect(
        service.changeMemberRole(admin, member.userId, "ADMIN"),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(repository.updateMemberRole).not.toHaveBeenCalled();
    });

    it("üyelik bu sırada değiştiyse 409 fırlatır", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(member);
      repository.updateMemberRole.mockResolvedValue(false);

      await expect(
        service.changeMemberRole(owner, member.userId, "ADMIN"),
      ).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe("removeMember", () => {
    it("ADMIN, MEMBER'ı çıkarır", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(member);
      repository.removeMember.mockResolvedValue(true);

      await service.removeMember(admin, member.userId);

      expect(repository.removeMember).toHaveBeenCalledWith(member);
    });

    it("hedef üye değilse 404 fırlatır ve silmez", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(null);

      await expect(
        service.removeMember(owner, "yabanci"),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(repository.removeMember).not.toHaveBeenCalled();
    });

    it("ADMIN, OWNER'ı çıkaramaz: 403 fırlatır ve silmez", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(owner);

      await expect(
        service.removeMember(admin, owner.userId),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(repository.removeMember).not.toHaveBeenCalled();
    });

    it("üyelik bu sırada değiştiyse 409 fırlatır", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(member);
      repository.removeMember.mockResolvedValue(false);

      await expect(
        service.removeMember(owner, member.userId),
      ).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe("transferOwnership", () => {
    it("OWNER, sahipliği ADMIN'e devreder", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(admin);
      repository.transferOwnership.mockResolvedValue(true);

      await service.transferOwnership(owner, admin.userId);

      expect(repository.transferOwnership).toHaveBeenCalledWith(owner, admin);
    });

    it("hedef üye değilse 404 fırlatır ve yazmaz", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(null);

      await expect(
        service.transferOwnership(owner, "yabanci"),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(repository.transferOwnership).not.toHaveBeenCalled();
    });

    it("hedef MEMBER ise 403 fırlatır ve yazmaz", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(member);

      await expect(
        service.transferOwnership(owner, member.userId),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(repository.transferOwnership).not.toHaveBeenCalled();
    });

    it("üyelik bu sırada değiştiyse 409 fırlatır", async () => {
      const { repository, service } = setup();
      repository.findMembership.mockResolvedValue(admin);
      repository.transferOwnership.mockResolvedValue(false);

      await expect(
        service.transferOwnership(owner, admin.userId),
      ).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe("leave", () => {
    it("MEMBER organizasyondan ayrılır", async () => {
      const { repository, service } = setup();
      repository.removeMember.mockResolvedValue(true);

      await service.leave(member);

      expect(repository.removeMember).toHaveBeenCalledWith(member);
    });

    it("OWNER ayrılamaz: 403 fırlatır ve silmez", async () => {
      const { repository, service } = setup();

      await expect(service.leave(owner)).rejects.toMatchObject({
        statusCode: 403,
      });
      expect(repository.removeMember).not.toHaveBeenCalled();
    });
  });
});

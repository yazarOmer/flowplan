import { randomUUID } from "node:crypto";
import { db } from "@config/db";
import type { OrganizationRole } from "@generated/enums";
import { PrismaOrganizationRepository } from "@modules/organization/organization.repository";

const EMAIL_DOMAIN = "@organization-repository.flowplan.dev";
const repository = new PrismaOrganizationRepository(db);

async function createUser(name = "Test Kullanıcı") {
  const id = randomUUID();
  return db.user.create({
    data: { id, name, email: `user-${id}${EMAIL_DOMAIN}` },
  });
}

async function createOrganization() {
  const owner = await createUser("Sahip");
  const organization = await repository.createWithOwner({
    name: "Acme",
    ownerId: owner.id,
  });
  return { owner, organization };
}

async function addMember(organizationId: string, role: OrganizationRole) {
  const user = await createUser(role);
  await db.organizationMember.create({
    data: { organizationId, userId: user.id, role },
  });
  return { organizationId, userId: user.id, role };
}

afterAll(async () => {
  const testUsers = { email: { endsWith: EMAIL_DOMAIN } };
  await db.organization.deleteMany({
    where: { members: { some: { user: testUsers } } },
  });
  await db.user.deleteMany({ where: testUsers });
  await db.$disconnect();
});

describe("PrismaOrganizationRepository", () => {
  it("organizasyonu OWNER üyeliğiyle birlikte oluşturur", async () => {
    const { owner, organization } = await createOrganization();

    const membership = await repository.findMembership(
      organization.id,
      owner.id,
    );

    expect(organization.name).toBe("Acme");
    expect(membership).toEqual({
      organizationId: organization.id,
      userId: owner.id,
      role: "OWNER",
    });
  });

  it("OWNER üyeliği oluşturulamazsa organizasyonu da oluşturmaz", async () => {
    const name = `Yarım ${randomUUID()}`;

    await expect(
      repository.createWithOwner({ name, ownerId: "olmayan-kullanici" }),
    ).rejects.toThrow();

    expect(await db.organization.count({ where: { name } })).toBe(0);
  });

  it("veritabanı ikinci bir OWNER'ı reddeder", async () => {
    const { organization } = await createOrganization();

    await expect(addMember(organization.id, "OWNER")).rejects.toMatchObject({
      code: "P2002",
    });
  });

  it("kullanıcının yalnızca kendi organizasyonlarını rolüyle listeler", async () => {
    const { organization } = await createOrganization();
    await createOrganization();
    const member = await addMember(organization.id, "MEMBER");

    const organizations = await repository.findAllByUserId(member.userId);

    expect(organizations).toEqual([{ ...organization, role: "MEMBER" }]);
  });

  it("üyeleri katılma sırasına göre kullanıcı bilgisiyle listeler", async () => {
    const { owner, organization } = await createOrganization();
    const member = await addMember(organization.id, "MEMBER");

    const members = await repository.findMembers(organization.id);

    expect(members.map(({ userId, role }) => ({ userId, role }))).toEqual([
      { userId: owner.id, role: "OWNER" },
      { userId: member.userId, role: "MEMBER" },
    ]);
    expect(members[0]).toEqual({
      userId: owner.id,
      name: owner.name,
      email: owner.email,
      image: null,
      role: "OWNER",
      joinedAt: expect.any(Date) as Date,
    });
  });

  it("organizasyonun adını günceller", async () => {
    const { organization } = await createOrganization();

    await repository.update(organization.id, { name: "Yeni Ad" });

    expect(await repository.findById(organization.id)).toMatchObject({
      name: "Yeni Ad",
    });
  });

  it("organizasyonla birlikte üyeliklerini de siler", async () => {
    const { owner, organization } = await createOrganization();

    await repository.delete(organization.id);

    expect(await repository.findById(organization.id)).toBeNull();
    expect(
      await repository.findMembership(organization.id, owner.id),
    ).toBeNull();
  });

  it("üyenin rolünü değiştirir", async () => {
    const { organization } = await createOrganization();
    const member = await addMember(organization.id, "MEMBER");

    expect(await repository.updateMemberRole(member, "ADMIN")).toBe(true);
    expect(
      await repository.findMembership(organization.id, member.userId),
    ).toMatchObject({ role: "ADMIN" });
  });

  it("üyeyi çıkarır", async () => {
    const { organization } = await createOrganization();
    const member = await addMember(organization.id, "MEMBER");

    expect(await repository.removeMember(member)).toBe(true);
    expect(
      await repository.findMembership(organization.id, member.userId),
    ).toBeNull();
  });

  it("rol okunduktan sonra değiştiyse üyeliğe dokunmaz", async () => {
    const { owner, organization } = await createOrganization();
    const staleMembership = {
      organizationId: organization.id,
      userId: owner.id,
      role: "ADMIN" as const,
    };

    expect(await repository.updateMemberRole(staleMembership, "MEMBER")).toBe(
      false,
    );
    expect(await repository.removeMember(staleMembership)).toBe(false);
    expect(
      await repository.findMembership(organization.id, owner.id),
    ).toMatchObject({ role: "OWNER" });
  });

  describe("transferOwnership", () => {
    async function setupTransfer() {
      const { owner, organization } = await createOrganization();
      const currentOwner = {
        organizationId: organization.id,
        userId: owner.id,
        role: "OWNER" as const,
      };
      const findRoles = async () => {
        const members = await repository.findMembers(organization.id);
        return Object.fromEntries(
          members.map(({ userId, role }) => [userId, role]),
        );
      };
      return { organization, currentOwner, findRoles };
    }

    it("iki rolü birlikte değiştirir", async () => {
      const { organization, currentOwner, findRoles } = await setupTransfer();
      const admin = await addMember(organization.id, "ADMIN");

      expect(await repository.transferOwnership(currentOwner, admin)).toBe(
        true,
      );
      expect(await findRoles()).toEqual({
        [currentOwner.userId]: "ADMIN",
        [admin.userId]: "OWNER",
      });
    });

    it("yeni sahibin rolü değiştiyse eski sahibi de değiştirmez", async () => {
      const { organization, currentOwner, findRoles } = await setupTransfer();
      const member = await addMember(organization.id, "MEMBER");

      expect(
        await repository.transferOwnership(currentOwner, {
          ...member,
          role: "ADMIN",
        }),
      ).toBe(false);
      expect(await findRoles()).toEqual({
        [currentOwner.userId]: "OWNER",
        [member.userId]: "MEMBER",
      });
    });

    it("aynı anda gelen iki devirden yalnızca biri başarılı olur", async () => {
      const { organization, currentOwner, findRoles } = await setupTransfer();
      const first = await addMember(organization.id, "ADMIN");
      const second = await addMember(organization.id, "ADMIN");

      const results = await Promise.all([
        repository.transferOwnership(currentOwner, first),
        repository.transferOwnership(currentOwner, second),
      ]);
      const roles = Object.values(await findRoles());

      expect(results.sort()).toEqual([false, true]);
      expect(roles.sort()).toEqual(["ADMIN", "ADMIN", "OWNER"]);
    });
  });
});

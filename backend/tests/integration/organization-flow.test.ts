import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";
import type { OrganizationRole } from "@generated/enums";

const app = createApp();
const TRUSTED_ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@organization-flow.flowplan.dev";

async function signUp(name: string) {
  const agent = request.agent(app);
  const response = await agent
    .post("/api/auth/sign-up/email")
    .set("Origin", TRUSTED_ORIGIN)
    .send({
      name,
      email: `user-${randomUUID()}${EMAIL_DOMAIN}`,
      password: "guclu-bir-sifre-123",
    });
  const { user } = response.body as { user: { id: string } };

  return { agent, id: user.id };
}

type TestUser = Awaited<ReturnType<typeof signUp>>;

let owner: TestUser;
let admin: TestUser;
let member: TestUser;
let outsider: TestUser;

async function createOrganization() {
  const response = await owner.agent
    .post("/api/organizations")
    .send({ name: "Acme" });
  const { organization } = response.body as { organization: { id: string } };

  await db.organizationMember.createMany({
    data: [
      { organizationId: organization.id, userId: admin.id, role: "ADMIN" },
      { organizationId: organization.id, userId: member.id, role: "MEMBER" },
    ],
  });

  return { id: organization.id, url: `/api/organizations/${organization.id}` };
}

async function findRole(
  organizationId: string,
  userId: string,
): Promise<OrganizationRole | undefined> {
  const membership = await db.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
  });
  return membership?.role;
}

beforeAll(async () => {
  owner = await signUp("Sahip");
  admin = await signUp("Yönetici");
  member = await signUp("Üye");
  outsider = await signUp("Yabancı");
});

afterAll(async () => {
  const testUsers = { email: { endsWith: EMAIL_DOMAIN } };
  await db.organization.deleteMany({
    where: { members: { some: { user: testUsers } } },
  });
  await db.user.deleteMany({ where: testUsers });
  await db.$disconnect();
});

describe("Organizasyon oluşturma ve okuma", () => {
  it("oturum yoksa 401 döner", async () => {
    const response = await request(app)
      .post("/api/organizations")
      .send({ name: "Acme" });

    expect(response.status).toBe(401);
  });

  it("oluşturan kişi OWNER olur ve organizasyonu listesinde görür", async () => {
    const founder = await signUp("Kurucu");

    const created = await founder.agent
      .post("/api/organizations")
      .send({ name: "  Yeni Şirket  ", role: "MEMBER" });
    const list = await founder.agent.get("/api/organizations");

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      organization: { name: "Yeni Şirket", role: "OWNER" },
    });
    expect(list.status).toBe(200);
    expect(list.body).toEqual({
      organizations: [(created.body as { organization: unknown }).organization],
    });
  });

  it("boş ad için alan bilgisiyle 400 döner", async () => {
    const response = await owner.agent
      .post("/api/organizations")
      .send({ name: "   " });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      details: [{ path: "name", message: "Organizasyon adı zorunlu" }],
    });
  });

  it("geçersiz organizasyon kimliği için 400 döner", async () => {
    const response = await owner.agent.get("/api/organizations/abc");

    expect(response.status).toBe(400);
  });

  it("üye, organizasyonu kendi rolüyle görür", async () => {
    const organization = await createOrganization();

    const response = await member.agent.get(organization.url);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      organization: { id: organization.id, role: "MEMBER" },
    });
  });

  it("üye, diğer üyeleri listeler", async () => {
    const organization = await createOrganization();

    const response = await member.agent.get(`${organization.url}/members`);
    const { members } = response.body as { members: { userId: string }[] };

    expect(response.status).toBe(200);
    expect(members.map(({ userId }) => userId).sort()).toEqual(
      [owner.id, admin.id, member.id].sort(),
    );
  });
});

describe("Organizasyonlar arası yalıtım", () => {
  it("üye olmayan kişi hiçbir uca erişemez: hepsi 404 döner", async () => {
    const { id, url } = await createOrganization();
    const { agent } = outsider;

    const responses = [
      await agent.get(url),
      await agent.patch(url).send({ name: "Ele geçirildi" }),
      await agent.delete(url),
      await agent.get(`${url}/members`),
      await agent.patch(`${url}/members/${member.id}`).send({ role: "ADMIN" }),
      await agent.delete(`${url}/members/${member.id}`),
      await agent.delete(`${url}/members/me`),
      await agent.post(`${url}/transfer-ownership`).send({ userId: admin.id }),
    ];

    expect(responses.map(({ status }) => status)).toEqual(
      responses.map(() => 404),
    );
    expect(await db.organization.findUnique({ where: { id } })).toMatchObject({
      name: "Acme",
    });
    expect(await findRole(id, member.id)).toBe("MEMBER");
  });

  it("OWNER, başka organizasyonun üyesine kendi organizasyonundan erişemez", async () => {
    const { id, url } = await createOrganization();
    const other = await outsider.agent
      .post("/api/organizations")
      .send({ name: "Başka" });
    const otherId = (other.body as { organization: { id: string } })
      .organization.id;

    const response = await owner.agent.delete(`${url}/members/${outsider.id}`);

    expect(response.status).toBe(404);
    expect(await findRole(otherId, outsider.id)).toBe("OWNER");
    expect(await findRole(id, owner.id)).toBe("OWNER");
  });
});

describe("Organizasyonu düzenleme ve silme", () => {
  it("OWNER adı değiştirir", async () => {
    const { url } = await createOrganization();

    const response = await owner.agent.patch(url).send({ name: "Yeni Ad" });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ organization: { name: "Yeni Ad" } });
  });

  it("ADMIN düzenleyemez ve silemez: 403 döner, veri değişmez", async () => {
    const { id, url } = await createOrganization();

    const update = await admin.agent.patch(url).send({ name: "Yetkisiz" });
    const remove = await admin.agent.delete(url);

    expect(update.status).toBe(403);
    expect(remove.status).toBe(403);
    expect(await db.organization.findUnique({ where: { id } })).toMatchObject({
      name: "Acme",
    });
  });

  it("OWNER organizasyonu siler", async () => {
    const { id, url } = await createOrganization();

    const response = await owner.agent.delete(url);

    expect(response.status).toBe(204);
    expect(await db.organization.findUnique({ where: { id } })).toBeNull();
  });
});

describe("Üye yönetimi", () => {
  it("OWNER, üyeyi ADMIN yapar", async () => {
    const { id, url } = await createOrganization();

    const response = await owner.agent
      .patch(`${url}/members/${member.id}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(204);
    expect(await findRole(id, member.id)).toBe("ADMIN");
  });

  it("OWNER rolü bu uçtan verilemez: 400 döner", async () => {
    const { id, url } = await createOrganization();

    const response = await owner.agent
      .patch(`${url}/members/${admin.id}`)
      .send({ role: "OWNER" });

    expect(response.status).toBe(400);
    expect(await findRole(id, admin.id)).toBe("ADMIN");
  });

  it("ADMIN rol değiştiremez: 403 döner", async () => {
    const { id, url } = await createOrganization();

    const response = await admin.agent
      .patch(`${url}/members/${member.id}`)
      .send({ role: "ADMIN" });

    expect(response.status).toBe(403);
    expect(await findRole(id, member.id)).toBe("MEMBER");
  });

  it("ADMIN, MEMBER'ı çıkarır ve çıkarılan kişi erişimini hemen kaybeder", async () => {
    const { id, url } = await createOrganization();

    const response = await admin.agent.delete(`${url}/members/${member.id}`);
    const access = await member.agent.get(url);

    expect(response.status).toBe(204);
    expect(await findRole(id, member.id)).toBeUndefined();
    expect(access.status).toBe(404);
  });

  it("ADMIN, OWNER'ı çıkaramaz: 403 döner", async () => {
    const { id, url } = await createOrganization();

    const response = await admin.agent.delete(`${url}/members/${owner.id}`);

    expect(response.status).toBe(403);
    expect(await findRole(id, owner.id)).toBe("OWNER");
  });

  it("MEMBER organizasyondan ayrılır", async () => {
    const { id, url } = await createOrganization();

    const response = await member.agent.delete(`${url}/members/me`);

    expect(response.status).toBe(204);
    expect(await findRole(id, member.id)).toBeUndefined();
  });

  it("OWNER ayrılamaz: 403 döner", async () => {
    const { id, url } = await createOrganization();

    const response = await owner.agent.delete(`${url}/members/me`);

    expect(response.status).toBe(403);
    expect(await findRole(id, owner.id)).toBe("OWNER");
  });
});

describe("Sahiplik devri", () => {
  it("OWNER devreder, ADMIN olur ve artık organizasyondan ayrılabilir", async () => {
    const { id, url } = await createOrganization();

    const transfer = await owner.agent
      .post(`${url}/transfer-ownership`)
      .send({ userId: admin.id });

    expect(transfer.status).toBe(204);
    expect(await findRole(id, admin.id)).toBe("OWNER");
    expect(await findRole(id, owner.id)).toBe("ADMIN");

    const leave = await owner.agent.delete(`${url}/members/me`);

    expect(leave.status).toBe(204);
  });

  it("MEMBER'a devredilemez: 403 döner, roller değişmez", async () => {
    const { id, url } = await createOrganization();

    const response = await owner.agent
      .post(`${url}/transfer-ownership`)
      .send({ userId: member.id });

    expect(response.status).toBe(403);
    expect(await findRole(id, owner.id)).toBe("OWNER");
    expect(await findRole(id, member.id)).toBe("MEMBER");
  });

  it("ADMIN sahipliği üzerine alamaz: 403 döner", async () => {
    const { id, url } = await createOrganization();

    const response = await admin.agent
      .post(`${url}/transfer-ownership`)
      .send({ userId: admin.id });

    expect(response.status).toBe(403);
    expect(await findRole(id, owner.id)).toBe("OWNER");
  });

  it("yeni sahip belirtilmezse 400 döner", async () => {
    const { url } = await createOrganization();

    const response = await owner.agent
      .post(`${url}/transfer-ownership`)
      .send({});

    expect(response.status).toBe(400);
  });
});

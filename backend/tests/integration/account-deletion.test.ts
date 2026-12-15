import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";
import { PrismaOrganizationRepository } from "@modules/organization/organization.repository";
import { PrismaUserRepository } from "@modules/user/user.repository";

const app = createApp();
const TRUSTED_ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@account-deletion.flowplan.dev";
const PASSWORD = "guclu-bir-sifre-123";
const DELETE_URL = "/api/users/me/delete";

async function signUp() {
  const agent = request.agent(app);
  const email = `user-${randomUUID()}${EMAIL_DOMAIN}`;
  const response = await agent
    .post("/api/auth/sign-up/email")
    .set("Origin", TRUSTED_ORIGIN)
    .send({ name: "Test Kullanıcı", email, password: PASSWORD });
  const { user } = response.body as { user: { id: string } };

  return { agent, email, id: user.id };
}

async function userExists(id: string) {
  return (await db.user.count({ where: { id } })) === 1;
}

afterAll(async () => {
  const testUsers = { email: { endsWith: EMAIL_DOMAIN } };
  await db.organization.deleteMany({
    where: { members: { some: { user: testUsers } } },
  });
  await db.user.deleteMany({ where: testUsers });
  await db.$disconnect();
});

describe("Hesap silme", () => {
  it("doğru şifreyle hesabı, oturumları ve giriş yöntemlerini siler", async () => {
    const { agent, email, id } = await signUp();

    const response = await agent.post(DELETE_URL).send({ password: PASSWORD });
    const signIn = await request(app)
      .post("/api/auth/sign-in/email")
      .set("Origin", TRUSTED_ORIGIN)
      .send({ email, password: PASSWORD });

    expect(response.status).toBe(204);
    expect(await userExists(id)).toBe(false);
    expect(await db.session.count({ where: { userId: id } })).toBe(0);
    expect(await db.account.count({ where: { userId: id } })).toBe(0);
    expect((await agent.get("/api/users/me")).status).toBe(401);
    expect(signIn.status).toBe(401);
  });

  it.each([
    ["şifre gönderilmezse", {}],
    ["şifre yanlışsa", { password: "yanlis-sifre-123" }],
  ])("%s 400 döner ve hesap durur", async (_title, body) => {
    const { agent, id } = await signUp();

    const response = await agent.post(DELETE_URL).send(body);

    expect(response.status).toBe(400);
    expect(await userExists(id)).toBe(true);
  });

  it("oturum yoksa 401 döner", async () => {
    const response = await request(app)
      .post(DELETE_URL)
      .send({ password: PASSWORD });

    expect(response.status).toBe(401);
  });

  it("OWNER hesabını silemez, organizasyonu silince silebilir", async () => {
    const { agent, id } = await signUp();
    const created = await agent
      .post("/api/organizations")
      .send({ name: "Acme" });
    const { organization } = created.body as { organization: { id: string } };

    const blocked = await agent.post(DELETE_URL).send({ password: PASSWORD });

    expect(blocked.status).toBe(409);
    expect(await userExists(id)).toBe(true);

    await agent.delete(`/api/organizations/${organization.id}`);
    const deleted = await agent.post(DELETE_URL).send({ password: PASSWORD });

    expect(deleted.status).toBe(204);
  });

  it("üyenin hesabı silinince organizasyon durur, üyelik silinir", async () => {
    const owner = await signUp();
    const member = await signUp();
    const organization = await db.organization.create({
      data: {
        name: "Acme",
        members: {
          create: [
            { userId: owner.id, role: "OWNER" },
            { userId: member.id, role: "MEMBER" },
          ],
        },
      },
    });

    const response = await member.agent
      .post(DELETE_URL)
      .send({ password: PASSWORD });
    const members = await db.organizationMember.findMany({
      where: { organizationId: organization.id },
    });

    expect(response.status).toBe(204);
    expect(members.map(({ userId }) => userId)).toEqual([owner.id]);
  });

  it("devir ve yeni sahibin hesap silmesi çakışırsa organizasyon sahipsiz kalmaz", async () => {
    const organizations = new PrismaOrganizationRepository(db);
    const users = new PrismaUserRepository(db);
    const owner = await signUp();
    const admin = await signUp();
    const { id: organizationId } = await organizations.createWithOwner({
      name: "Acme",
      ownerId: owner.id,
    });
    await db.organizationMember.create({
      data: { organizationId, userId: admin.id, role: "ADMIN" },
    });

    const [transferred, deleted] = await Promise.all([
      organizations.transferOwnership(
        { organizationId, userId: owner.id, role: "OWNER" },
        { organizationId, userId: admin.id, role: "ADMIN" },
      ),
      users.deleteUnlessOwner(admin.id),
    ]);

    expect(transferred).not.toBe(deleted);
    expect(
      await db.organizationMember.count({
        where: { organizationId, role: "OWNER" },
      }),
    ).toBe(1);
  });

  it("better-auth'un şifresiz silme ucu kapalıdır", async () => {
    const { agent, id } = await signUp();

    const response = await agent
      .post("/api/auth/delete-user")
      .set("Origin", TRUSTED_ORIGIN)
      .send({});

    expect(response.status).toBe(404);
    expect(await userExists(id)).toBe(true);
  });
});

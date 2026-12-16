import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";
import { emailSender } from "@config/email";

const app = createApp();
const TRUSTED_ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@invitation-flow.flowplan.dev";

function uniqueEmail() {
  return `user-${randomUUID()}${EMAIL_DOMAIN}`;
}

async function signUp(email = uniqueEmail()) {
  const agent = request.agent(app);
  const response = await agent
    .post("/api/auth/sign-up/email")
    .set("Origin", TRUSTED_ORIGIN)
    .send({ name: "Test Kullanıcı", email, password: "guclu-bir-sifre-123" });
  const { user } = response.body as { user: { id: string } };

  return { agent, email, id: user.id };
}

type TestUser = Awaited<ReturnType<typeof signUp>>;

let owner: TestUser;
let admin: TestUser;
let member: TestUser;

async function createOrganization() {
  const { id } = await db.organization.create({
    data: {
      name: "Acme",
      members: {
        create: [
          { userId: owner.id, role: "OWNER" },
          { userId: admin.id, role: "ADMIN" },
          { userId: member.id, role: "MEMBER" },
        ],
      },
    },
  });
  return { id, url: `/api/organizations/${id}/invitations` };
}

async function invite(
  url: string,
  email: string,
  { actor = owner, role = "MEMBER" } = {},
) {
  const send = jest.spyOn(emailSender, "send").mockResolvedValue(undefined);
  const response = await actor.agent.post(url).send({ email, role });
  const text = send.mock.lastCall?.[0].text ?? "";
  const { invitation } = response.body as { invitation?: { id: string } };

  return {
    response,
    invitationId: invitation?.id ?? "",
    token: /token=([\w-]+)/.exec(text)?.[1] ?? "",
  };
}

function accept(user: TestUser, token: string) {
  return user.agent.post("/api/invitations/accept").send({ token });
}

function preview(token: string) {
  return request(app).post("/api/invitations/preview").send({ token });
}

async function findRole(organizationId: string, userId: string) {
  const membership = await db.organizationMember.findUnique({
    where: { organizationId_userId: { organizationId, userId } },
  });
  return membership?.role;
}

beforeAll(async () => {
  owner = await signUp();
  admin = await signUp();
  member = await signUp();
});

afterAll(async () => {
  const testUsers = { email: { endsWith: EMAIL_DOMAIN } };
  await db.organization.deleteMany({
    where: { members: { some: { user: testUsers } } },
  });
  await db.user.deleteMany({ where: testUsers });
  await db.$disconnect();
});

describe("Davet gönderme", () => {
  it("davet oluşturur, yanıtta token veya özeti bulunmaz", async () => {
    const { url } = await createOrganization();
    const email = uniqueEmail();

    const { response, token } = await invite(url, email.toUpperCase());

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      invitation: { email, role: "MEMBER" },
    });
    expect(token).not.toBe("");
    expect(response.text).not.toContain(token);
    expect(response.text).not.toContain("tokenHash");
  });

  it("MEMBER davet gönderemez, listeleyemez ve iptal edemez: 403 döner", async () => {
    const { url } = await createOrganization();
    const { invitationId } = await invite(url, uniqueEmail());

    const { response } = await invite(url, uniqueEmail(), { actor: member });
    const list = await member.agent.get(url);
    const cancel = await member.agent.delete(`${url}/${invitationId}`);

    expect([response.status, list.status, cancel.status]).toEqual([
      403, 403, 403,
    ]);
  });

  it("ADMIN yalnızca MEMBER davet edebilir", async () => {
    const { url } = await createOrganization();

    const asMember = await invite(url, uniqueEmail(), { actor: admin });
    const asAdmin = await invite(url, uniqueEmail(), {
      actor: admin,
      role: "ADMIN",
    });

    expect(asMember.response.status).toBe(201);
    expect(asAdmin.response.status).toBe(403);
  });

  it.each([
    ["OWNER rolü", { email: "a@example.com", role: "OWNER" }],
    ["geçersiz e-posta", { email: "gecersiz", role: "MEMBER" }],
  ])("%s için 400 döner", async (_title, body) => {
    const { url } = await createOrganization();

    const response = await owner.agent.post(url).send(body);

    expect(response.status).toBe(400);
  });

  it("zaten üye olan kişi davet edilemez: 409 döner", async () => {
    const { url } = await createOrganization();

    const { response } = await invite(url, member.email);

    expect(response.status).toBe(409);
  });

  it("yeniden davet eskisini yeniler ve eski bağlantıyı geçersiz kılar", async () => {
    const { url } = await createOrganization();
    const email = uniqueEmail();
    const first = await invite(url, email);
    const second = await invite(url, email);

    const list = await owner.agent.get(url);

    expect((list.body as { invitations: unknown[] }).invitations).toHaveLength(
      1,
    );
    expect((await preview(first.token)).status).toBe(404);
    expect((await preview(second.token)).status).toBe(200);
  });
});

describe("Davet iptali", () => {
  it("iptal edilen davet kullanılamaz", async () => {
    const { id, url } = await createOrganization();
    const { token, invitationId } = await invite(url, uniqueEmail());
    const guest = await signUp();

    const cancel = await admin.agent.delete(`${url}/${invitationId}`);
    const response = await accept(guest, token);

    expect(cancel.status).toBe(204);
    expect(response.status).toBe(404);
    expect(await findRole(id, guest.id)).toBeUndefined();
  });

  it("başka organizasyonun daveti iptal edilemez: 404 döner", async () => {
    const first = await createOrganization();
    const second = await createOrganization();
    const { token, invitationId } = await invite(first.url, uniqueEmail());

    const response = await owner.agent.delete(`${second.url}/${invitationId}`);

    expect(response.status).toBe(404);
    expect((await preview(token)).status).toBe(200);
  });
});

describe("Davet kabulü", () => {
  it("davet, giriş yapmadan önizlenebilir", async () => {
    const { url } = await createOrganization();
    const email = uniqueEmail();
    const { token } = await invite(url, email);

    const response = await preview(token);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      invitation: {
        organizationName: "Acme",
        inviterName: "Test Kullanıcı",
        email,
        role: "MEMBER",
        expiresAt: expect.any(String) as string,
      },
    });
  });

  it("yeni kayıt olan kişi davetteki rolle katılır", async () => {
    const { id, url } = await createOrganization();
    const email = uniqueEmail();
    const { token } = await invite(url, email, { role: "ADMIN" });
    const guest = await signUp(email);

    expect(await findRole(id, guest.id)).toBeUndefined();

    const response = await accept(guest, token);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ organizationId: id });
    expect(await findRole(id, guest.id)).toBe("ADMIN");
  });

  it("oturum yoksa kabul edilemez: 401 döner", async () => {
    const { url } = await createOrganization();
    const { token } = await invite(url, uniqueEmail());

    const response = await request(app)
      .post("/api/invitations/accept")
      .send({ token });

    expect(response.status).toBe(401);
  });

  it("süresi dolmuş davet kullanılamaz", async () => {
    const { id, url } = await createOrganization();
    const { token } = await invite(url, uniqueEmail());
    await db.invitation.updateMany({
      where: { organizationId: id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const guest = await signUp();

    expect((await preview(token)).status).toBe(404);
    expect((await accept(guest, token)).status).toBe(404);
    expect(await findRole(id, guest.id)).toBeUndefined();
  });

  it("zaten üye olan kişi kabul ederse 409 alır, davet ve rolü değişmez", async () => {
    const { id, url } = await createOrganization();
    const { token } = await invite(url, uniqueEmail(), { role: "ADMIN" });

    const response = await accept(member, token);

    expect(response.status).toBe(409);
    expect(await findRole(id, member.id)).toBe("MEMBER");
    expect((await preview(token)).status).toBe(200);
  });

  it("aynı bağlantıyı aynı anda kullanan iki kişiden yalnızca biri katılır", async () => {
    const { id, url } = await createOrganization();
    const { token } = await invite(url, uniqueEmail());
    const first = await signUp();
    const second = await signUp();

    const responses = await Promise.all([
      accept(first, token),
      accept(second, token),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 404]);
    expect(
      await db.organizationMember.count({ where: { organizationId: id } }),
    ).toBe(4);
  });
});

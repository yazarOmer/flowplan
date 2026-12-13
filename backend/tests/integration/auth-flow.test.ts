import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";

const app = createApp();
const TRUSTED_ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@integration-test.flowplan.dev";

function createTestUser() {
  return {
    name: "Test Kullanıcı",
    email: `user-${randomUUID()}${EMAIL_DOMAIN}`,
    password: "guclu-bir-sifre-123",
  };
}

afterAll(async () => {
  await db.user.deleteMany({
    where: { email: { endsWith: EMAIL_DOMAIN } },
  });
  await db.$disconnect();
});

describe("Kimlik doğrulama akışı", () => {
  it("oturum çerezi olmadan /api/users/me 401 döner", async () => {
    const response = await request(app).get("/api/users/me");

    expect(response.status).toBe(401);
  });

  it("kayıt olan kullanıcı /api/users/me ile kendini görür", async () => {
    const agent = request.agent(app);
    const user = createTestUser();

    const signUp = await agent
      .post("/api/auth/sign-up/email")
      .set("Origin", TRUSTED_ORIGIN)
      .send(user);

    expect(signUp.status).toBe(200);

    const me = await agent.get("/api/users/me");

    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({
      user: { email: user.email, name: user.name },
    });
  });

  it("şifreyi düz metin olarak saklamaz", async () => {
    const user = createTestUser();

    await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", TRUSTED_ORIGIN)
      .send(user);

    const account = await db.account.findFirstOrThrow({
      where: { user: { email: user.email }, providerId: "credential" },
    });

    expect(account.password).toBeTruthy();
    expect(account.password).not.toBe(user.password);
  });

  it("güvenilmeyen bir Origin'den gelen kaydı reddeder", async () => {
    const user = createTestUser();

    const response = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", "http://kotu-niyetli-site.com")
      .send(user);

    expect(response.status).toBe(403);

    const created = await db.user.findUnique({ where: { email: user.email } });
    expect(created).toBeNull();
  });
});

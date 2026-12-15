import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";

const app = createApp();
const TRUSTED_ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@user-profile.flowplan.dev";

async function signUp() {
  const agent = request.agent(app);
  const email = `user-${randomUUID()}${EMAIL_DOMAIN}`;
  await agent
    .post("/api/auth/sign-up/email")
    .set("Origin", TRUSTED_ORIGIN)
    .send({
      name: "Test Kullanıcı",
      email,
      password: "guclu-bir-sifre-123",
    });

  return { agent, email };
}

afterAll(async () => {
  await db.user.deleteMany({
    where: { email: { endsWith: EMAIL_DOMAIN } },
  });
  await db.$disconnect();
});

describe("Kullanıcı profili", () => {
  it("yeni kullanıcının saat dilimi Europe/Istanbul olur", async () => {
    const { agent, email } = await signUp();

    const response = await agent.get("/api/users/me");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: expect.any(String) as string,
        name: "Test Kullanıcı",
        email,
        image: null,
        timezone: "Europe/Istanbul",
      },
    });
  });

  it("adı ve saat dilimini günceller", async () => {
    const { agent } = await signUp();

    const update = await agent
      .patch("/api/users/me")
      .send({ name: "  Yeni Ad  ", timezone: "Europe/Berlin" });
    const me = await agent.get("/api/users/me");

    expect(update.status).toBe(200);
    expect(update.body).toMatchObject({
      user: { name: "Yeni Ad", timezone: "Europe/Berlin" },
    });
    expect(me.body).toEqual(update.body);
  });

  it("yalnızca gönderilen alanı değiştirir", async () => {
    const { agent } = await signUp();

    const response = await agent
      .patch("/api/users/me")
      .send({ timezone: "America/New_York" });

    expect(response.body).toMatchObject({
      user: { name: "Test Kullanıcı", timezone: "America/New_York" },
    });
  });

  it("e-posta bu uçtan değiştirilemez", async () => {
    const { agent, email } = await signUp();

    const response = await agent
      .patch("/api/users/me")
      .send({ name: "Yeni Ad", email: `baska${EMAIL_DOMAIN}` });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ user: { email } });
  });

  it.each([
    ["boş ad", { name: "   " }],
    ["geçersiz saat dilimi", { timezone: "Mars/Olympus" }],
    ["boş gövde", {}],
  ])("%s için 400 döner", async (_title, body) => {
    const { agent } = await signUp();

    const response = await agent.patch("/api/users/me").send(body);

    expect(response.status).toBe(400);
  });

  it("oturum yoksa 401 döner", async () => {
    const response = await request(app)
      .patch("/api/users/me")
      .send({ name: "Yeni Ad" });

    expect(response.status).toBe(401);
  });

  it("better-auth'un doğrulamasız güncelleme ucu kapalıdır", async () => {
    const { agent } = await signUp();

    const response = await agent
      .post("/api/auth/update-user")
      .set("Origin", TRUSTED_ORIGIN)
      .send({ name: "" });
    const me = await agent.get("/api/users/me");

    expect(response.status).toBe(404);
    expect(me.body).toMatchObject({ user: { name: "Test Kullanıcı" } });
  });
});

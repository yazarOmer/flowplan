import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";
import { emailSender } from "@config/email";

const app = createApp();
const TRUSTED_ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@password-reset.flowplan.dev";
const OLD_PASSWORD = "eski-sifre-123";
const NEW_PASSWORD = "yeni-sifre-456";

function post(path: string, body: object, agent = request.agent(app)) {
  return agent
    .post(`/api/auth${path}`)
    .set("Origin", TRUSTED_ORIGIN)
    .send(body);
}

async function signUp() {
  const agent = request.agent(app);
  const email = `user-${randomUUID()}${EMAIL_DOMAIN}`;
  await post(
    "/sign-up/email",
    { name: "Test Kullanıcı", email, password: OLD_PASSWORD },
    agent,
  );

  return { agent, email };
}

function mockEmailSender() {
  return jest.spyOn(emailSender, "send").mockResolvedValue(undefined);
}

async function requestToken(email: string) {
  const send = mockEmailSender();
  await post("/request-password-reset", { email });
  const text = send.mock.lastCall?.[0].text ?? "";

  return /token=([\w-]+)/.exec(text)?.[1];
}

afterAll(async () => {
  const users = await db.user.findMany({
    where: { email: { endsWith: EMAIL_DOMAIN } },
    select: { id: true },
  });
  const ids = users.map(({ id }) => id);
  await db.verification.deleteMany({ where: { value: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

describe("Şifre sıfırlama", () => {
  it("frontend adresine giden bağlantıyı kullanıcıya gönderir", async () => {
    const { email } = await signUp();
    const send = mockEmailSender();

    const response = await post("/request-password-reset", { email });

    expect(response.status).toBe(200);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.lastCall?.[0].to).toBe(email);
    expect(send.mock.lastCall?.[0].text).toContain(
      "http://localhost:3000/reset-password?token=",
    );
  });

  it("kayıtlı olmayan adres için aynı yanıtı döner ve e-posta göndermez", async () => {
    const { email } = await signUp();
    const send = mockEmailSender();

    const known = await post("/request-password-reset", { email });
    send.mockClear();
    const unknown = await post("/request-password-reset", {
      email: `yok-${randomUUID()}${EMAIL_DOMAIN}`,
    });

    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    expect(send).not.toHaveBeenCalled();
  });

  it("yanıt, e-posta gönderiminin bitmesini beklemez", async () => {
    const { email } = await signUp();
    jest
      .spyOn(emailSender, "send")
      .mockReturnValue(new Promise<void>(() => undefined));

    const response = await post("/request-password-reset", { email });

    expect(response.status).toBe(200);
  });

  it("yeni şifreyi geçerli kılar, eskisini ve açık oturumları iptal eder", async () => {
    const { agent, email } = await signUp();
    const token = await requestToken(email);

    const reset = await post("/reset-password", {
      token,
      newPassword: NEW_PASSWORD,
    });

    expect(reset.status).toBe(200);
    expect((await agent.get("/api/users/me")).status).toBe(401);
    expect(
      (await post("/sign-in/email", { email, password: OLD_PASSWORD })).status,
    ).toBe(401);
    expect(
      (await post("/sign-in/email", { email, password: NEW_PASSWORD })).status,
    ).toBe(200);
  });

  it("bağlantı ikinci kez kullanılamaz", async () => {
    const { email } = await signUp();
    const token = await requestToken(email);
    await post("/reset-password", { token, newPassword: NEW_PASSWORD });

    const second = await post("/reset-password", {
      token,
      newPassword: "baska-sifre-789",
    });

    expect(second.status).toBe(400);
  });

  it("süresi dolmuş bağlantı reddedilir", async () => {
    const { email } = await signUp();
    const token = await requestToken(email);
    await db.verification.updateMany({
      where: { identifier: `reset-password:${token}` },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const response = await post("/reset-password", {
      token,
      newPassword: NEW_PASSWORD,
    });

    expect(response.status).toBe(400);
    expect(
      (await post("/sign-in/email", { email, password: OLD_PASSWORD })).status,
    ).toBe(200);
  });

  it("kısa şifre reddedilir ve bağlantı geçerli kalır", async () => {
    const { email } = await signUp();
    const token = await requestToken(email);

    const short = await post("/reset-password", { token, newPassword: "kisa" });
    const valid = await post("/reset-password", {
      token,
      newPassword: NEW_PASSWORD,
    });

    expect(short.status).toBe(400);
    expect(valid.status).toBe(200);
  });
});

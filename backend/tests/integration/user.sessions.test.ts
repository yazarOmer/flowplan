import { randomUUID } from "node:crypto";
import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";

const app = createApp();
const TRUSTED_ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@user-sessions.flowplan.dev";
const PASSWORD = "guclu-bir-sifre-123";
const SESSIONS_URL = "/api/users/me/sessions";

interface SessionBody {
  id: string;
  isCurrent: boolean;
  userAgent: string | null;
}

async function signUp() {
  const agent = request.agent(app);
  const email = `user-${randomUUID()}${EMAIL_DOMAIN}`;
  await agent
    .post("/api/auth/sign-up/email")
    .set("Origin", TRUSTED_ORIGIN)
    .set("User-Agent", "Bilgisayar")
    .send({ name: "Test Kullanıcı", email, password: PASSWORD });

  return { agent, email };
}

async function signIn(email: string, userAgent: string) {
  const agent = request.agent(app);
  await agent
    .post("/api/auth/sign-in/email")
    .set("Origin", TRUSTED_ORIGIN)
    .set("User-Agent", userAgent)
    .send({ email, password: PASSWORD });

  return agent;
}

async function listSessions(agent: Awaited<ReturnType<typeof signIn>>) {
  const response = await agent.get(SESSIONS_URL);
  return (response.body as { sessions: SessionBody[] }).sessions;
}

afterAll(async () => {
  await db.user.deleteMany({
    where: { email: { endsWith: EMAIL_DOMAIN } },
  });
  await db.$disconnect();
});

describe("Oturum yönetimi", () => {
  it("oturumları cihaz bilgisiyle listeler ve mevcut olanı işaretler", async () => {
    const { agent, email } = await signUp();
    await signIn(email, "Telefon");

    const sessions = await listSessions(agent);

    expect(sessions).toHaveLength(2);
    expect(
      sessions.map(({ userAgent, isCurrent }) => ({ userAgent, isCurrent })),
    ).toEqual(
      expect.arrayContaining([
        { userAgent: "Bilgisayar", isCurrent: true },
        { userAgent: "Telefon", isCurrent: false },
      ]),
    );
  });

  it("yanıtta oturum token'ı bulunmaz", async () => {
    const { agent } = await signUp();

    const response = await agent.get(SESSIONS_URL);

    expect(response.status).toBe(200);
    expect(response.text).not.toContain("token");
  });

  it("süresi dolmuş oturumu listelemez", async () => {
    const { agent, email } = await signUp();
    await signIn(email, "Eski");
    await db.session.updateMany({
      where: { user: { email }, userAgent: "Eski" },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect(await listSessions(agent)).toHaveLength(1);
  });

  it("seçilen oturumu sonlandırır ve o cihaz erişimini hemen kaybeder", async () => {
    const { agent, email } = await signUp();
    const phone = await signIn(email, "Telefon");
    const sessions = await listSessions(agent);
    const phoneSession = sessions.find(({ isCurrent }) => !isCurrent);

    const response = await agent.delete(`${SESSIONS_URL}/${phoneSession?.id}`);

    expect(response.status).toBe(204);
    expect((await phone.get("/api/users/me")).status).toBe(401);
    expect((await agent.get("/api/users/me")).status).toBe(200);
  });

  it("mevcut oturum dışındakilerin hepsini sonlandırır", async () => {
    const { agent, email } = await signUp();
    const phone = await signIn(email, "Telefon");
    const tablet = await signIn(email, "Tablet");

    const response = await agent.delete(SESSIONS_URL);

    expect(response.status).toBe(204);
    expect((await phone.get("/api/users/me")).status).toBe(401);
    expect((await tablet.get("/api/users/me")).status).toBe(401);
    expect(await listSessions(agent)).toHaveLength(1);
  });

  it("başka kullanıcının oturumu sonlandırılamaz: 404 döner", async () => {
    const attacker = await signUp();
    const victim = await signUp();
    const [victimSession] = await listSessions(victim.agent);

    const response = await attacker.agent.delete(
      `${SESSIONS_URL}/${victimSession?.id}`,
    );

    expect(response.status).toBe(404);
    expect((await victim.agent.get("/api/users/me")).status).toBe(200);
  });

  it("bir kullanıcının toplu sonlandırması diğer kullanıcıları etkilemez", async () => {
    const first = await signUp();
    const second = await signUp();

    await first.agent.delete(SESSIONS_URL);

    expect((await second.agent.get("/api/users/me")).status).toBe(200);
  });

  it("oturum yoksa 401 döner", async () => {
    const response = await request(app).get(SESSIONS_URL);

    expect(response.status).toBe(401);
  });

  it.each([
    ["GET", "/list-sessions"],
    ["POST", "/revoke-session"],
    ["POST", "/revoke-sessions"],
    ["POST", "/revoke-other-sessions"],
  ] as const)("better-auth'un %s %s ucu kapalıdır", async (method, path) => {
    const { agent } = await signUp();
    const url = `/api/auth${path}`;

    const response =
      method === "GET"
        ? await agent.get(url)
        : await agent.post(url).set("Origin", TRUSTED_ORIGIN).send({});

    expect(response.status).toBe(404);
  });
});

import request from "supertest";
import { createApp } from "../../src/app";
import { db } from "@config/db";

const app = createApp();

afterAll(async () => {
  await db.$disconnect();
});

describe("Health uçları", () => {
  it("GET /health süreç ayaktaysa 200 döner", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("GET /health/ready veritabanına ulaşabiliyorsa 200 döner", async () => {
    const response = await request(app).get("/health/ready");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ready", database: "up" });
  });
});

describe("Genel hata yanıtları", () => {
  it("bilinmeyen bir adres için JSON 404 döner", async () => {
    const response = await request(app).get("/olmayan-adres");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      message: "GET /olmayan-adres bulunamadı",
    });
  });

  it("bozuk JSON gövdesi için 400 döner", async () => {
    const response = await request(app)
      .post("/api/users/me")
      .set("Content-Type", "application/json")
      .send("{bozuk");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      message: "İstek gövdesi geçerli bir JSON değil",
    });
  });
});

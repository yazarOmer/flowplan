import { z } from "zod";
import { AppError } from "@core/errors/app-error";
import { validate } from "@core/middlewares/validate";
import {
  asResponse,
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../../../helpers/express-mocks";

const bodySchema = z.object({
  title: z.string().trim().min(1),
});

const paramsSchema = z.object({
  id: z.uuid(),
});

const VALID_ID = "0b6f1c3e-8a1b-4c2d-9e3f-1a2b3c4d5e6f";

function runValidate(
  schemas: Parameters<typeof validate>[0],
  request: { body?: unknown; params?: Record<string, string> },
) {
  const req = createMockRequest(request);
  const next = createMockNext();
  let thrown: unknown;

  try {
    void validate(schemas)(req, asResponse(createMockResponse()), next);
  } catch (error) {
    thrown = error;
  }

  return { req, next, thrown };
}

describe("validate middleware", () => {
  it("geçerli gövdede next'i çağırır", () => {
    const { next, thrown } = runValidate(
      { body: bodySchema },
      { body: { title: "Görev" } },
    );

    expect(thrown).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("gövdeyi Zod'un temizlediği veriyle değiştirir", () => {
    const { req } = runValidate(
      { body: bodySchema },
      { body: { title: "  Görev  ", role: "OWNER" } },
    );

    expect(req.body).toEqual({ title: "Görev" });
  });

  it("geçersiz gövdede alan bilgisiyle 400 fırlatır ve next'i çağırmaz", () => {
    const { next, thrown } = runValidate(
      { body: bodySchema },
      { body: { title: "" } },
    );

    expect(thrown).toBeInstanceOf(AppError);
    expect(thrown).toMatchObject({
      statusCode: 400,
      details: [{ path: "title" }],
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("geçersiz URL parametresinde 400 fırlatır", () => {
    const { next, thrown } = runValidate(
      { params: paramsSchema },
      { params: { id: "abc" } },
    );

    expect(thrown).toMatchObject({
      statusCode: 400,
      details: [{ path: "id" }],
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("parametreler geçerliyse next'i çağırır", () => {
    const { next, thrown } = runValidate(
      { params: paramsSchema },
      { params: { id: VALID_ID } },
    );

    expect(thrown).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });
});

import type { Auth } from "@config/auth";
import { AppError } from "@core/errors/app-error";
import { createAuthenticateMiddleware } from "@core/middlewares/authenticate";
import {
  asResponse,
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../../../helpers/express-mocks";

function createFakeAuth(getSessionResult: unknown) {
  const getSession = jest.fn().mockResolvedValue(getSessionResult);
  const auth = { api: { getSession } } as unknown as Auth;
  return { auth, getSession };
}

describe("authenticate middleware", () => {
  it("oturum yoksa 401 AppError fırlatır ve next'i çağırmaz", async () => {
    const { auth } = createFakeAuth(null);
    const authenticate = createAuthenticateMiddleware(auth);
    const req = createMockRequest();
    const next = createMockNext();

    const promise = authenticate(req, asResponse(createMockResponse()), next);

    await expect(promise).rejects.toBeInstanceOf(AppError);
    await expect(promise).rejects.toMatchObject({ statusCode: 401 });
    expect(next).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });

  it("oturum varsa kullanıcıyı ve oturumu isteğe ekler, next'i çağırır", async () => {
    const user = { id: "user-1", email: "omer@example.com" };
    const session = { id: "session-1", userId: "user-1" };
    const { auth } = createFakeAuth({ user, session });
    const authenticate = createAuthenticateMiddleware(auth);
    const req = createMockRequest();
    const next = createMockNext();

    await authenticate(req, asResponse(createMockResponse()), next);

    expect(req.user).toEqual(user);
    expect(req.session).toEqual(session);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it("getSession'a isteğin başlıklarını iletir", async () => {
    const { auth, getSession } = createFakeAuth(null);
    const authenticate = createAuthenticateMiddleware(auth);
    const req = createMockRequest({
      headers: { cookie: "better-auth.session_token=abc" },
    });

    await authenticate(
      req,
      asResponse(createMockResponse()),
      createMockNext(),
    ).catch(() => undefined);

    expect(getSession).toHaveBeenCalledTimes(1);
    const [{ headers }] = getSession.mock.calls[0] as [{ headers: Headers }];
    expect(headers.get("cookie")).toBe("better-auth.session_token=abc");
  });

  it("getSession beklenmeyen bir hata fırlatırsa hatayı yutmaz", async () => {
    const getSession = jest
      .fn()
      .mockRejectedValue(new Error("Veritabanına ulaşılamıyor"));
    const auth = { api: { getSession } } as unknown as Auth;
    const authenticate = createAuthenticateMiddleware(auth);
    const next = createMockNext();

    const promise = authenticate(
      createMockRequest(),
      asResponse(createMockResponse()),
      next,
    );

    await expect(promise).rejects.toThrow("Veritabanına ulaşılamıyor");
    await expect(promise).rejects.not.toBeInstanceOf(AppError);
    expect(next).not.toHaveBeenCalled();
  });
});

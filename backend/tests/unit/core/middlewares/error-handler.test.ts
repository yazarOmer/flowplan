import { AppError } from "@core/errors/app-error";
import { errorHandler } from "@core/middlewares/error-handler";
import {
  asResponse,
  createMockNext,
  createMockRequest,
  createMockResponse,
} from "../../../helpers/express-mocks";

function runErrorHandler(error: unknown) {
  const res = createMockResponse();
  errorHandler(error, createMockRequest(), asResponse(res), createMockNext());
  return res;
}

describe("errorHandler", () => {
  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("AppError'ı kendi durum kodu ve mesajıyla yanıtlar", () => {
    const res = runErrorHandler(new AppError("Proje bulunamadı", 404));

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ message: "Proje bulunamadı" });
  });

  it("AppError'ın details alanını yanıta ekler", () => {
    const details = [{ path: "title", message: "Zorunlu" }];
    const res = runErrorHandler(new AppError("Geçersiz", 400, details));

    expect(res.json).toHaveBeenCalledWith({ message: "Geçersiz", details });
  });

  it("5xx AppError'ı nedeniyle birlikte loglar, 4xx'i loglamaz", () => {
    const error = new AppError("E-posta gönderilemedi", 502, undefined, {
      cause: new Error("Resend yanıt vermedi"),
    });

    runErrorHandler(new AppError("Proje bulunamadı", 404));
    expect(console.error).not.toHaveBeenCalled();

    const res = runErrorHandler(error);
    expect(console.error).toHaveBeenCalledWith(error);
    expect(res.json).toHaveBeenCalledWith({ message: "E-posta gönderilemedi" });
  });

  it("bozuk JSON hatasını 400'e çevirir", () => {
    const res = runErrorHandler({ type: "entity.parse.failed" });

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("beklenmeyen hatada 500 döner ve iç mesajı sızdırmaz", () => {
    const res = runErrorHandler(new Error('relation "User" does not exist'));

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      message: "Beklenmeyen bir hata oluştu",
    });
    expect(console.error).toHaveBeenCalled();
  });
});

import type { Resend } from "resend";
import { ResendEmailSender } from "@core/email/resend-email-sender";

const MESSAGE = {
  to: "kullanici@example.com",
  subject: "Konu",
  html: "<p>İçerik</p>",
  text: "İçerik",
};

function setup(result: object) {
  const send = jest.fn().mockResolvedValue(result);
  const resend = { emails: { send } } as unknown as Pick<Resend, "emails">;

  return {
    send,
    sender: new ResendEmailSender(resend, "FlowPlan <test@flowplan.dev>"),
  };
}

describe("ResendEmailSender", () => {
  it("e-postayı gönderen adresiyle birlikte Resend'e iletir", async () => {
    const { send, sender } = setup({ data: { id: "1" }, error: null });

    await sender.send(MESSAGE);

    expect(send).toHaveBeenCalledWith({
      from: "FlowPlan <test@flowplan.dev>",
      ...MESSAGE,
    });
  });

  it("Resend hata dönerse hata fırlatır", async () => {
    const { sender } = setup({
      data: null,
      error: { name: "validation_error", message: "Alan adı doğrulanmadı" },
    });

    await expect(sender.send(MESSAGE)).rejects.toThrow(
      "E-posta gönderilemedi (validation_error): Alan adı doğrulanmadı",
    );
  });
});

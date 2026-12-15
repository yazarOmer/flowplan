import { passwordResetEmail } from "@core/email/templates/password-reset";

const RESET_URL = "http://localhost:3000/reset-password?token=abc";

describe("passwordResetEmail", () => {
  it("bağlantıyı hem HTML hem düz metin sürümüne koyar", () => {
    const email = passwordResetEmail({ name: "Ayşe", resetUrl: RESET_URL });

    expect(email.html).toContain(`href="${RESET_URL}"`);
    expect(email.text).toContain(RESET_URL);
    expect(email.text).toContain("Merhaba Ayşe,");
  });

  it("addaki HTML'i etkisiz hale getirir", () => {
    const { html } = passwordResetEmail({
      name: `<a href="http://kotu.com">Tıkla</a>`,
      resetUrl: RESET_URL,
    });

    expect(html).not.toContain(`<a href="http://kotu.com">`);
    expect(html).toContain("&lt;a href=&quot;http://kotu.com&quot;&gt;");
  });
});

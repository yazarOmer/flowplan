import type { EmailContent } from "@shared/interfaces/email-sender.interface";
import { escapeHtml } from "./escape-html";

export function passwordResetEmail({
  name,
  resetUrl,
}: {
  name: string;
  resetUrl: string;
}): EmailContent {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);

  return {
    subject: "FlowPlan şifreni sıfırla",
    text: [
      `Merhaba ${name},`,
      "FlowPlan şifreni sıfırlamak için bu bağlantıyı aç:",
      resetUrl,
      "Bağlantı 1 saat geçerlidir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin, şifren değişmez.",
    ].join("\n\n"),
    html: `<!DOCTYPE html>
<html lang="tr">
  <body style="margin:0;padding:32px 16px;background:#f5f5f5;font-family:Arial,sans-serif;color:#1f1f1f">
    <div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e5e5e5;border-radius:8px;font-size:16px;line-height:1.5">
      <p style="margin:0 0 16px">Merhaba ${safeName},</p>
      <p style="margin:0 0 24px">FlowPlan şifreni sıfırlamak için düğmeye tıkla.</p>
      <p style="margin:0 0 24px">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:6px">Şifremi sıfırla</a>
      </p>
      <p style="margin:0;font-size:14px;color:#595959">Bağlantı 1 saat geçerlidir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin, şifren değişmez.</p>
    </div>
  </body>
</html>`,
  };
}

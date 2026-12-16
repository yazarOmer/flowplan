import type { EmailContent } from "@shared/interfaces/email-sender.interface";
import { escapeHtml } from "./escape-html";

export function invitationEmail({
  organizationName,
  inviterName,
  inviteUrl,
}: {
  organizationName: string;
  inviterName: string;
  inviteUrl: string;
}): EmailContent {
  const safeOrganization = escapeHtml(organizationName);
  const safeInviter = escapeHtml(inviterName);
  const safeUrl = escapeHtml(inviteUrl);

  return {
    subject: `${organizationName} seni FlowPlan'a davet ediyor`,
    text: [
      "Merhaba,",
      `${inviterName}, seni FlowPlan'da ${organizationName} organizasyonuna davet etti. Katılmak için bu bağlantıyı aç:`,
      inviteUrl,
      "Bağlantı 7 gün geçerlidir ve bir kez kullanılabilir. Bu daveti beklemiyorsan bu e-postayı yok sayabilirsin.",
    ].join("\n\n"),
    html: `<!DOCTYPE html>
<html lang="tr">
  <body style="margin:0;padding:32px 16px;background:#f5f5f5;font-family:Arial,sans-serif;color:#1f1f1f">
    <div style="max-width:480px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #e5e5e5;border-radius:8px;font-size:16px;line-height:1.5">
      <p style="margin:0 0 16px">Merhaba,</p>
      <p style="margin:0 0 24px">${safeInviter}, seni FlowPlan'da <strong>${safeOrganization}</strong> organizasyonuna davet etti.</p>
      <p style="margin:0 0 24px">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:6px">Daveti görüntüle</a>
      </p>
      <p style="margin:0;font-size:14px;color:#595959">Bağlantı 7 gün geçerlidir ve bir kez kullanılabilir. Bu daveti beklemiyorsan bu e-postayı yok sayabilirsin.</p>
    </div>
  </body>
</html>`,
  };
}

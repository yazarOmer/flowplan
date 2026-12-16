import { invitationEmail } from "@core/email/templates/invitation";

describe("invitationEmail", () => {
  it("organizasyonu, davet edeni ve bağlantıyı içerir", () => {
    const inviteUrl = "http://localhost:3000/invite?token=abc";

    const email = invitationEmail({
      organizationName: "Acme",
      inviterName: "Ayşe",
      inviteUrl,
    });

    expect(email.subject).toContain("Acme");
    expect(email.text).toContain("Ayşe");
    expect(email.text).toContain(inviteUrl);
    expect(email.html).toContain(`href="${inviteUrl}"`);
  });

  it("organizasyon ve davet eden adındaki HTML'i etkisiz hale getirir", () => {
    const { html } = invitationEmail({
      organizationName: "<img src=x>",
      inviterName: "<script>",
      inviteUrl: "http://localhost:3000/invite?token=abc",
    });

    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script>");
  });
});

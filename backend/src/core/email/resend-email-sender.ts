import type { Resend } from "resend";
import type {
  EmailMessage,
  IEmailSender,
} from "@shared/interfaces/email-sender.interface";

export class ResendEmailSender implements IEmailSender {
  constructor(
    private readonly resend: Pick<Resend, "emails">,
    private readonly from: string,
  ) {}

  async send({ to, subject, html, text }: EmailMessage): Promise<void> {
    const { error } = await this.resend.emails.send({
      from: this.from,
      to,
      subject,
      html,
      text,
    });

    if (error) {
      throw new Error(
        `E-posta gönderilemedi (${error.name}): ${error.message}`,
      );
    }
  }
}

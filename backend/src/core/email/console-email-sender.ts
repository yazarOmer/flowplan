import type {
  EmailMessage,
  IEmailSender,
} from "@shared/interfaces/email-sender.interface";

/** Geliştirmede e-postayı göndermek yerine terminale yazar. */
export class ConsoleEmailSender implements IEmailSender {
  async send({ to, subject, text }: EmailMessage): Promise<void> {
    console.log(`\n--- E-posta: ${to} | ${subject} ---\n${text}\n---\n`);
    return Promise.resolve();
  }
}

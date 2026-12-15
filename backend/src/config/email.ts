import { Resend } from "resend";
import { ConsoleEmailSender } from "@core/email/console-email-sender";
import { ResendEmailSender } from "@core/email/resend-email-sender";
import type { IEmailSender } from "@shared/interfaces/email-sender.interface";
import { env } from "./env";

function createEmailSender(): IEmailSender {
  // Testler, .env'de gerçek anahtar olsa bile asla e-posta göndermez
  if (env.NODE_ENV === "test" || !env.RESEND_API_KEY) {
    return new ConsoleEmailSender();
  }

  return new ResendEmailSender(new Resend(env.RESEND_API_KEY), env.EMAIL_FROM);
}

export const emailSender = createEmailSender();

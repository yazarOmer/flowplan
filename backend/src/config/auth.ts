import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "./db";
import { env } from "./env";
import { passwordResetEmail } from "@core/email/templates/password-reset";
import { emailSender } from "./email";

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: env.TRUSTED_ORIGINS,
  emailAndPassword: {
    enabled: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      const resetUrl = new URL("/reset-password", env.FRONTEND_URL);
      resetUrl.searchParams.set("token", token);

      await emailSender.send({
        to: user.email,
        ...passwordResetEmail({ name: user.name, resetUrl: resetUrl.href }),
      });
    },
  },
  user: {
    additionalFields: {
      timezone: {
        type: "string",
        required: true,
        defaultValue: "Europe/Istanbul",
        input: false,
      },
    },
  },
  disabledPaths: [
    "/update-user",
    "/list-sessions",
    "/revoke-session",
    "/revoke-sessions",
    "/revoke-other-sessions",
  ],
  advanced: {
    disableOriginCheck: false,
    backgroundTasks: {
      // Yanıt e-postayı beklemez: süre farkı hesabın var olduğunu sızdırırdı.
      // Gönderim hatasını better-auth yakalayıp loglar.
      handler: (task) => void task,
    },
  },
});

export type Auth = typeof auth;

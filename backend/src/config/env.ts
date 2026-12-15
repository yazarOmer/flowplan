import "dotenv/config";
import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    TRUSTED_ORIGINS: z
      .string()
      .transform((value) => value.split(",").map((origin) => origin.trim()))
      .pipe(z.array(z.url()).min(1)),
    FRONTEND_URL: z.url(),
    EMAIL_FROM: z.string().min(1),
    RESEND_API_KEY: z
      .string()
      .optional()
      .transform((value) => value || undefined),
  })
  .refine(
    ({ NODE_ENV, RESEND_API_KEY }) =>
      NODE_ENV !== "production" || RESEND_API_KEY !== undefined,
    { path: ["RESEND_API_KEY"], error: "Production ortamında zorunlu" },
  );

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Ortam değişkenleri geçersiz:\n" + z.prettifyError(parsed.error),
  );
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;

import { z } from "zod";

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const updateProfileSchema = z
  .object({
    name: z
      .string("Ad metin olmalı")
      .trim()
      .min(1, "Ad zorunlu")
      .max(100, "Ad en fazla 100 karakter olabilir")
      .optional(),
    timezone: z
      .string("Saat dilimi metin olmalı")
      .refine(isTimeZone, "Geçersiz saat dilimi")
      .optional(),
  })
  .refine(
    ({ name, timezone }) => name !== undefined || timezone !== undefined,
    "Güncellenecek en az bir alan gönderilmeli",
  );

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;

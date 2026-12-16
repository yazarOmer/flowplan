import { z } from "zod";
import {
  changeMemberRoleSchema,
  organizationParamsSchema,
} from "@modules/organization/organization.dto";

export const createInvitationSchema = changeMemberRoleSchema.extend({
  email: z
    .string("E-posta zorunlu")
    .trim()
    .toLowerCase()
    .pipe(z.email("Geçerli bir e-posta adresi girin")),
});

export const invitationTokenSchema = z.object({
  token: z.string("Davet bağlantısı eksik").min(1, "Davet bağlantısı eksik"),
});

export const invitationParamsSchema = organizationParamsSchema.extend({
  invitationId: z.uuid("Geçersiz davet kimliği"),
});

export type CreateInvitationDto = z.infer<typeof createInvitationSchema>;
export type InvitationTokenDto = z.infer<typeof invitationTokenSchema>;

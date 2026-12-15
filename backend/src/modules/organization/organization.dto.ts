import { z } from "zod";
import { OrganizationRole } from "@generated/enums";

const organizationNameSchema = z
  .string("Organizasyon adı zorunlu")
  .trim()
  .min(1, "Organizasyon adı zorunlu")
  .max(100, "Organizasyon adı en fazla 100 karakter olabilir");

export const createOrganizationSchema = z.object({
  name: organizationNameSchema,
});

export const updateOrganizationSchema = z.object({
  name: organizationNameSchema,
});

export const changeMemberRoleSchema = z.object({
  role: z.enum(
    [OrganizationRole.ADMIN, OrganizationRole.MEMBER],
    "Rol ADMIN veya MEMBER olmalı",
  ),
});

export const transferOwnershipSchema = z.object({
  userId: z.string("Yeni sahip zorunlu").min(1, "Yeni sahip zorunlu"),
});

export const organizationParamsSchema = z.object({
  organizationId: z.uuid("Geçersiz organizasyon kimliği"),
});

export const organizationMemberParamsSchema = organizationParamsSchema.extend({
  userId: z.string().min(1),
});

export type CreateOrganizationDto = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationDto = z.infer<typeof updateOrganizationSchema>;
export type ChangeMemberRoleDto = z.infer<typeof changeMemberRoleSchema>;
export type TransferOwnershipDto = z.infer<typeof transferOwnershipSchema>;

import type { OrganizationRole } from "@generated/enums";
import type { AssignableOrganizationRole } from "./organization.repository.interface";

export interface Invitation {
  id: string;
  email: string;
  role: OrganizationRole;
  expiresAt: Date;
  createdAt: Date;
}

export interface InvitationDetails {
  organizationName: string;
  inviterName: string | null;
  email: string;
  role: OrganizationRole;
  expiresAt: Date;
}

export interface SaveInvitationData {
  organizationId: string;
  email: string;
  role: AssignableOrganizationRole;
  tokenHash: string;
  invitedById: string;
  expiresAt: Date;
}

export type AcceptInvitationResult =
  | { status: "accepted"; organizationId: string }
  | { status: "invalid" }
  | { status: "already-member" };

export interface IInvitationRepository {
  isMemberEmail(organizationId: string, email: string): Promise<boolean>;

  /** Aynı adrese bekleyen davet varsa onu yeniler, eski bağlantı geçersiz olur. */
  save(data: SaveInvitationData): Promise<Invitation>;

  findAllByOrganizationId(organizationId: string): Promise<Invitation[]>;
  findValidByTokenHash(tokenHash: string): Promise<InvitationDetails | null>;
  delete(organizationId: string, invitationId: string): Promise<boolean>;

  /** Daveti siler ve üyeliği oluşturur: ya ikisi birden olur ya hiçbiri. */
  accept(tokenHash: string, userId: string): Promise<AcceptInvitationResult>;
}

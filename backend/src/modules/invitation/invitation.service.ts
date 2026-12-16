import { createHash, randomBytes } from "node:crypto";
import { invitationEmail } from "@core/email/templates/invitation";
import { AppError } from "@core/errors/app-error";
import { OrganizationPolicy } from "@core/policies/organization.policy";
import type { IEmailSender } from "@shared/interfaces/email-sender.interface";
import type {
  IInvitationRepository,
  Invitation,
  InvitationDetails,
} from "@shared/interfaces/invitation.repository.interface";
import type {
  AssignableOrganizationRole,
  IOrganizationRepository,
  OrganizationMembership,
} from "@shared/interfaces/organization.repository.interface";

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

interface CreateInvitationInput {
  actor: OrganizationMembership;
  inviterName: string;
  email: string;
  role: AssignableOrganizationRole;
}

export class InvitationService {
  constructor(
    private readonly invitations: IInvitationRepository,
    private readonly organizations: Pick<IOrganizationRepository, "findById">,
    private readonly emailSender: IEmailSender,
    private readonly frontendUrl: string,
  ) {}

  async create({
    actor,
    inviterName,
    email,
    role,
  }: CreateInvitationInput): Promise<Invitation> {
    const { organizationId } = actor;

    if (!OrganizationPolicy.canInvite(actor.role, role)) {
      throw new AppError("Bu rolle davet gönderme yetkiniz yok", 403);
    }

    const organization = await this.organizations.findById(organizationId);
    if (!organization) {
      throw new AppError("Organizasyon bulunamadı", 404);
    }

    if (await this.invitations.isMemberEmail(organizationId, email)) {
      throw new AppError("Bu kişi zaten organizasyonun üyesi", 409);
    }

    const token = randomBytes(32).toString("base64url");
    const invitation = await this.invitations.save({
      organizationId,
      email,
      role,
      tokenHash: hashToken(token),
      invitedById: actor.userId,
      expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
    });

    try {
      await this.emailSender.send({
        to: email,
        ...invitationEmail({
          organizationName: organization.name,
          inviterName,
          inviteUrl: this.buildInviteUrl(token),
        }),
      });
    } catch (cause) {
      await this.invitations.delete(organizationId, invitation.id);
      throw new AppError(
        "Davet e-postası gönderilemedi, lütfen tekrar deneyin",
        502,
        undefined,
        { cause },
      );
    }

    return invitation;
  }

  async list(organizationId: string): Promise<Invitation[]> {
    return this.invitations.findAllByOrganizationId(organizationId);
  }

  async cancel(organizationId: string, invitationId: string): Promise<void> {
    const deleted = await this.invitations.delete(organizationId, invitationId);

    if (!deleted) {
      throw new AppError("Davet bulunamadı", 404);
    }
  }

  async preview(token: string): Promise<InvitationDetails> {
    const invitation = await this.invitations.findValidByTokenHash(
      hashToken(token),
    );

    if (!invitation) {
      throw invalidInvitation();
    }

    return invitation;
  }

  async accept(
    token: string,
    userId: string,
  ): Promise<{ organizationId: string }> {
    const result = await this.invitations.accept(hashToken(token), userId);

    switch (result.status) {
      case "accepted":
        return { organizationId: result.organizationId };
      case "already-member":
        throw new AppError("Bu organizasyonun zaten üyesisiniz", 409);
      case "invalid":
        throw invalidInvitation();
    }
  }

  private buildInviteUrl(token: string): string {
    const url = new URL("/invite", this.frontendUrl);
    url.searchParams.set("token", token);
    return url.href;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function invalidInvitation(): AppError {
  return new AppError("Davet geçersiz veya süresi dolmuş", 404);
}

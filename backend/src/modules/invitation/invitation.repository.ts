import { Prisma, type PrismaClient } from "@generated/client";
import type {
  AcceptInvitationResult,
  IInvitationRepository,
  Invitation,
  InvitationDetails,
  SaveInvitationData,
} from "@shared/interfaces/invitation.repository.interface";

const invitationSelect = {
  id: true,
  email: true,
  role: true,
  expiresAt: true,
  createdAt: true,
} satisfies Prisma.InvitationSelect;

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export class PrismaInvitationRepository implements IInvitationRepository {
  constructor(private readonly db: PrismaClient) {}

  async isMemberEmail(organizationId: string, email: string): Promise<boolean> {
    const count = await this.db.organizationMember.count({
      where: { organizationId, user: { email } },
    });

    return count > 0;
  }

  async save({
    organizationId,
    email,
    ...data
  }: SaveInvitationData): Promise<Invitation> {
    return this.db.invitation.upsert({
      where: { organizationId_email: { organizationId, email } },
      create: { organizationId, email, ...data },
      update: data,
      select: invitationSelect,
    });
  }

  async findAllByOrganizationId(organizationId: string): Promise<Invitation[]> {
    return this.db.invitation.findMany({
      where: { organizationId },
      select: invitationSelect,
      orderBy: { createdAt: "desc" },
    });
  }

  async findValidByTokenHash(
    tokenHash: string,
  ): Promise<InvitationDetails | null> {
    const invitation = await this.db.invitation.findUnique({
      where: { tokenHash, expiresAt: { gt: new Date() } },
      select: {
        email: true,
        role: true,
        expiresAt: true,
        organization: { select: { name: true } },
        invitedBy: { select: { name: true } },
      },
    });

    if (!invitation) {
      return null;
    }

    const { organization, invitedBy, ...details } = invitation;
    return {
      ...details,
      organizationName: organization.name,
      inviterName: invitedBy?.name ?? null,
    };
  }

  async delete(organizationId: string, invitationId: string): Promise<boolean> {
    const { count } = await this.db.invitation.deleteMany({
      where: { id: invitationId, organizationId },
    });

    return count === 1;
  }

  async accept(
    tokenHash: string,
    userId: string,
  ): Promise<AcceptInvitationResult> {
    try {
      return await this.db.$transaction(async (tx) => {
        const invitation = await tx.invitation.findUnique({
          where: { tokenHash, expiresAt: { gt: new Date() } },
          select: { id: true, organizationId: true, role: true },
        });
        if (!invitation) {
          return { status: "invalid" };
        }

        // Aynı bağlantıyı aynı anda kullanan iki istekten yalnızca biri siler
        const { count } = await tx.invitation.deleteMany({
          where: { id: invitation.id, tokenHash },
        });
        if (count === 0) {
          return { status: "invalid" };
        }

        const { organizationId, role } = invitation;
        await tx.organizationMember.create({
          data: { organizationId, userId, role },
        });
        return { status: "accepted", organizationId };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return { status: "already-member" };
      }
      throw error;
    }
  }
}

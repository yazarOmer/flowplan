import { AppError } from "@core/errors/app-error";
import { OrganizationPolicy } from "@core/policies/organization.policy";
import { OrganizationRole } from "@generated/enums";
import type {
  AssignableOrganizationRole,
  IOrganizationRepository,
  Organization,
  OrganizationMemberDetails,
  OrganizationMembership,
  OrganizationWithRole,
} from "@shared/interfaces/organization.repository.interface";

export class OrganizationService {
  constructor(private readonly organizations: IOrganizationRepository) {}

  async create(
    ownerId: string,
    data: { name: string },
  ): Promise<OrganizationWithRole> {
    const organization = await this.organizations.createWithOwner({
      name: data.name,
      ownerId,
    });

    return { ...organization, role: OrganizationRole.OWNER };
  }

  async listForUser(userId: string): Promise<OrganizationWithRole[]> {
    return this.organizations.findAllByUserId(userId);
  }

  async getForMember(
    actor: OrganizationMembership,
  ): Promise<OrganizationWithRole> {
    const organization = await this.organizations.findById(
      actor.organizationId,
    );

    if (!organization) {
      throw new AppError("Organizasyon bulunamadı", 404);
    }

    return { ...organization, role: actor.role };
  }

  async update(
    organizationId: string,
    data: { name: string },
  ): Promise<Organization> {
    return this.organizations.update(organizationId, data);
  }

  async delete(organizationId: string): Promise<void> {
    await this.organizations.delete(organizationId);
  }

  async listMembers(
    organizationId: string,
  ): Promise<OrganizationMemberDetails[]> {
    return this.organizations.findMembers(organizationId);
  }

  async changeMemberRole(
    actor: OrganizationMembership,
    targetUserId: string,
    newRole: AssignableOrganizationRole,
  ): Promise<void> {
    const target = await this.getTargetMembership(actor, targetUserId);

    if (!OrganizationPolicy.canChangeMemberRole(actor.role, target.role)) {
      throw new AppError("Bu üyenin rolünü değiştirme yetkiniz yok", 403);
    }

    const updated = await this.organizations.updateMemberRole(target, newRole);
    this.assertMembershipUnchanged(updated);
  }

  async removeMember(
    actor: OrganizationMembership,
    targetUserId: string,
  ): Promise<void> {
    const target = await this.getTargetMembership(actor, targetUserId);

    if (!OrganizationPolicy.canRemoveMember(actor.role, target.role)) {
      throw new AppError("Bu üyeyi çıkarma yetkiniz yok", 403);
    }

    const removed = await this.organizations.removeMember(target);
    this.assertMembershipUnchanged(removed);
  }

  async transferOwnership(
    actor: OrganizationMembership,
    targetUserId: string,
  ): Promise<void> {
    const target = await this.getTargetMembership(actor, targetUserId);

    if (!OrganizationPolicy.canTransferOwnership(actor.role, target.role)) {
      throw new AppError(
        "Sahipliği yalnızca OWNER, bir ADMIN'e devredebilir",
        403,
      );
    }

    const transferred = await this.organizations.transferOwnership(
      actor,
      target,
    );
    this.assertMembershipUnchanged(transferred);
  }

  async leave(actor: OrganizationMembership): Promise<void> {
    if (!OrganizationPolicy.canLeaveOrganization(actor.role)) {
      throw new AppError(
        "Organizasyondan ayrılmadan önce sahipliği devretmeniz gerekiyor",
        403,
      );
    }

    const removed = await this.organizations.removeMember(actor);
    this.assertMembershipUnchanged(removed);
  }

  private async getTargetMembership(
    actor: OrganizationMembership,
    targetUserId: string,
  ): Promise<OrganizationMembership> {
    const target = await this.organizations.findMembership(
      actor.organizationId,
      targetUserId,
    );

    if (!target) {
      throw new AppError("Üye bulunamadı", 404);
    }

    return target;
  }

  private assertMembershipUnchanged(applied: boolean): void {
    if (!applied) {
      throw new AppError(
        "Üyelik bu sırada değişti, sayfayı yenileyip tekrar deneyin",
        409,
      );
    }
  }
}

import type { Request, Response } from "express";
import { getOrganizationMembership, getUser } from "@core/http/request-context";
import type {
  ChangeMemberRoleDto,
  CreateOrganizationDto,
  TransferOwnershipDto,
  UpdateOrganizationDto,
} from "./organization.dto";
import type { OrganizationService } from "./organization.service";

export class OrganizationController {
  constructor(private readonly service: OrganizationService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const organization = await this.service.create(
      getUser(req).id,
      req.body as CreateOrganizationDto,
    );

    res.status(201).json({ organization });
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const organizations = await this.service.listForUser(getUser(req).id);

    res.status(200).json({ organizations });
  };

  get = async (req: Request, res: Response): Promise<void> => {
    const organization = await this.service.getForMember(
      getOrganizationMembership(req),
    );

    res.status(200).json({ organization });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { organizationId } = getOrganizationMembership(req);
    const organization = await this.service.update(
      organizationId,
      req.body as UpdateOrganizationDto,
    );

    res.status(200).json({ organization });
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const { organizationId } = getOrganizationMembership(req);
    await this.service.delete(organizationId);

    res.status(204).end();
  };

  listMembers = async (req: Request, res: Response): Promise<void> => {
    const { organizationId } = getOrganizationMembership(req);
    const members = await this.service.listMembers(organizationId);

    res.status(200).json({ members });
  };

  changeMemberRole = async (req: Request, res: Response): Promise<void> => {
    const { role } = req.body as ChangeMemberRoleDto;
    await this.service.changeMemberRole(
      getOrganizationMembership(req),
      req.params.userId as string,
      role,
    );

    res.status(204).end();
  };

  removeMember = async (req: Request, res: Response): Promise<void> => {
    await this.service.removeMember(
      getOrganizationMembership(req),
      req.params.userId as string,
    );

    res.status(204).end();
  };

  transferOwnership = async (req: Request, res: Response): Promise<void> => {
    const { userId } = req.body as TransferOwnershipDto;
    await this.service.transferOwnership(
      getOrganizationMembership(req),
      userId,
    );

    res.status(204).end();
  };

  leave = async (req: Request, res: Response): Promise<void> => {
    await this.service.leave(getOrganizationMembership(req));

    res.status(204).end();
  };
}

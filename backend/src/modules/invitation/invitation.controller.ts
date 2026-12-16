import type { Request, Response } from "express";
import { getOrganizationMembership, getUser } from "@core/http/request-context";
import type { CreateInvitationDto, InvitationTokenDto } from "./invitation.dto";
import type { InvitationService } from "./invitation.service";

export class InvitationController {
  constructor(private readonly service: InvitationService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const { email, role } = req.body as CreateInvitationDto;
    const invitation = await this.service.create({
      actor: getOrganizationMembership(req),
      inviterName: getUser(req).name,
      email,
      role,
    });

    res.status(201).json({ invitation });
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const { organizationId } = getOrganizationMembership(req);
    const invitations = await this.service.list(organizationId);

    res.status(200).json({ invitations });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const { organizationId } = getOrganizationMembership(req);
    await this.service.cancel(
      organizationId,
      req.params.invitationId as string,
    );

    res.status(204).end();
  };

  preview = async (req: Request, res: Response): Promise<void> => {
    const { token } = req.body as InvitationTokenDto;
    const invitation = await this.service.preview(token);

    res.status(200).json({ invitation });
  };

  accept = async (req: Request, res: Response): Promise<void> => {
    const { token } = req.body as InvitationTokenDto;
    const result = await this.service.accept(token, getUser(req).id);

    res.status(200).json(result);
  };
}

import type { Request, Response } from "express";
import { getSession, getUser } from "@core/http/request-context";
import type { SessionService } from "./session.service";

export class SessionController {
  constructor(private readonly service: SessionService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const sessions = await this.service.list(
      getUser(req).id,
      getSession(req).id,
    );

    res.status(200).json({ sessions });
  };

  revoke = async (req: Request, res: Response): Promise<void> => {
    await this.service.revoke(getUser(req).id, req.params.sessionId as string);

    res.status(204).end();
  };

  revokeOthers = async (req: Request, res: Response): Promise<void> => {
    await this.service.revokeOthers(getUser(req).id, getSession(req).id);

    res.status(204).end();
  };
}

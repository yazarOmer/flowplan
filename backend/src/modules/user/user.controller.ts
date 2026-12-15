import type { Request, Response } from "express";
import { getSession, getUser } from "@core/http/request-context";
import type { UserProfile } from "@shared/interfaces/user.repository.interface";
import type { DeleteAccountDto, UpdateProfileDto } from "./user.dto";
import type { UserService } from "./user.service";

export class UserController {
  constructor(private readonly service: UserService) {}

  getProfile = (req: Request, res: Response): void => {
    const { id, name, email, image, timezone } = getUser(req);
    const user: UserProfile = {
      id,
      name,
      email,
      image: image ?? null,
      timezone,
    };

    res.status(200).json({ user });
  };

  updateProfile = async (req: Request, res: Response): Promise<void> => {
    const user = await this.service.updateProfile(
      getUser(req).id,
      req.body as UpdateProfileDto,
    );

    res.status(200).json({ user });
  };

  deleteAccount = async (req: Request, res: Response): Promise<void> => {
    const { password } = req.body as DeleteAccountDto;
    await this.service.deleteAccount({
      userId: getUser(req).id,
      signedInAt: getSession(req).createdAt,
      password,
    });

    res.status(204).end();
  };
}

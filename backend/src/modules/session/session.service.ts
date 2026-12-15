import { AppError } from "@core/errors/app-error";
import type {
  ISessionRepository,
  UserSession,
} from "@shared/interfaces/session.repository.interface";

export interface UserSessionView extends UserSession {
  isCurrent: boolean;
}

export class SessionService {
  constructor(private readonly sessions: ISessionRepository) {}

  async list(
    userId: string,
    currentSessionId: string,
  ): Promise<UserSessionView[]> {
    const sessions = await this.sessions.findActiveByUserId(userId);

    return sessions.map((session) => ({
      ...session,
      isCurrent: session.id === currentSessionId,
    }));
  }

  async revoke(userId: string, sessionId: string): Promise<void> {
    const revoked = await this.sessions.deleteForUser(userId, sessionId);

    if (!revoked) {
      throw new AppError("Oturum bulunamadı", 404);
    }
  }

  async revokeOthers(userId: string, currentSessionId: string): Promise<void> {
    await this.sessions.deleteOthers(userId, currentSessionId);
  }
}

import type { PrismaClient } from "@generated/client";
import type {
  ISessionRepository,
  UserSession,
} from "@shared/interfaces/session.repository.interface";

export class PrismaSessionRepository implements ISessionRepository {
  constructor(private readonly db: PrismaClient) {}

  async findActiveByUserId(userId: string): Promise<UserSession[]> {
    return this.db.session.findMany({
      where: { userId, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        updatedAt: true,
        expiresAt: true,
      },
      orderBy: { updatedAt: "desc" },
    });
  }

  async deleteForUser(userId: string, sessionId: string): Promise<boolean> {
    const { count } = await this.db.session.deleteMany({
      where: { id: sessionId, userId },
    });

    return count === 1;
  }

  async deleteOthers(userId: string, currentSessionId: string): Promise<void> {
    await this.db.session.deleteMany({
      where: { userId, id: { not: currentSessionId } },
    });
  }
}

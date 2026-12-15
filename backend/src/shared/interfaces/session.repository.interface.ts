export interface UserSession {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}

export interface ISessionRepository {
  findActiveByUserId(userId: string): Promise<UserSession[]>;

  /** Oturum bu kullanıcıya ait değilse silmez ve `false` döner. */
  deleteForUser(userId: string, sessionId: string): Promise<boolean>;

  deleteOthers(userId: string, currentSessionId: string): Promise<void>;
}

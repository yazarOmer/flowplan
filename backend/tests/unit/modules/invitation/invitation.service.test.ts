import type { OrganizationRole } from "@generated/enums";
import { InvitationService } from "@modules/invitation/invitation.service";
import type { IInvitationRepository } from "@shared/interfaces/invitation.repository.interface";

const DAY = 24 * 60 * 60 * 1000;
const ORGANIZATION = {
  id: "org-1",
  name: "Acme",
  createdAt: new Date(),
  updatedAt: new Date(),
};

function setup() {
  const repository = {
    isMemberEmail: jest.fn().mockResolvedValue(false),
    save: jest.fn().mockResolvedValue({ id: "davet-1" }),
    findAllByOrganizationId: jest.fn(),
    findValidByTokenHash: jest.fn(),
    delete: jest.fn().mockResolvedValue(true),
    accept: jest.fn(),
  } satisfies jest.Mocked<IInvitationRepository>;
  const findById = jest.fn().mockResolvedValue(ORGANIZATION);
  const send = jest.fn().mockResolvedValue(undefined);

  return {
    repository,
    send,
    service: new InvitationService(
      repository,
      { findById },
      { send },
      "http://localhost:3000",
    ),
  };
}

function input(actorRole: OrganizationRole, role: "ADMIN" | "MEMBER") {
  return {
    actor: { organizationId: "org-1", userId: "user-1", role: actorRole },
    inviterName: "Ayşe",
    email: "yeni@example.com",
    role,
  };
}

describe("InvitationService.create", () => {
  it("7 gün geçerli davet kaydeder, veritabanına token'ın kendisini yazmaz", async () => {
    const { repository, send, service } = setup();
    const before = Date.now();

    await service.create(input("ADMIN", "MEMBER"));

    const [saved] = repository.save.mock.lastCall as [
      { tokenHash: string; expiresAt: Date },
    ];
    const [message] = send.mock.lastCall as [{ text: string }];
    const token = /\/invite\?token=([\w-]+)/.exec(message.text)?.[1] ?? "";

    expect(token).toHaveLength(43);
    expect(saved.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(saved)).not.toContain(token);
    expect(saved.expiresAt.getTime() - before).toBeGreaterThanOrEqual(7 * DAY);
    expect(saved.expiresAt.getTime() - before).toBeLessThan(7 * DAY + 5000);
  });

  it("ADMIN, ADMIN davet edemez: 403 fırlatır, kaydetmez ve göndermez", async () => {
    const { repository, send, service } = setup();

    await expect(service.create(input("ADMIN", "ADMIN"))).rejects.toMatchObject(
      { statusCode: 403 },
    );
    expect(repository.save).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("kişi zaten üyeyse 409 fırlatır, kaydetmez ve göndermez", async () => {
    const { repository, send, service } = setup();
    repository.isMemberEmail.mockResolvedValue(true);

    await expect(
      service.create(input("OWNER", "MEMBER")),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(repository.save).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("e-posta gönderilemezse daveti siler ve 502 fırlatır", async () => {
    const { repository, send, service } = setup();
    const cause = new Error("Resend yanıt vermedi");
    send.mockRejectedValue(cause);

    await expect(
      service.create(input("OWNER", "MEMBER")),
    ).rejects.toMatchObject({ statusCode: 502, cause });
    expect(repository.delete).toHaveBeenCalledWith("org-1", "davet-1");
  });
});

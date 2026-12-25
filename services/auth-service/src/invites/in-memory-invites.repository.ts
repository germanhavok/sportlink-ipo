import { Clock } from "../common/clock";
import { ApiException } from "../common/api-exception";
import { EventInvite } from "./event-invite.entity";
import { InvitesRepository, NewInvite } from "./invites.repository";

export interface InvitesStore {
  invites: EventInvite[];
  inviteSequence: number;
}

/** Повторяет хранение ссылок и счётчиков в откатываемом состоянии тестовой транзакции. */
export class InMemoryInvitesRepository implements InvitesRepository {
  constructor(
    private readonly state: () => InvitesStore,
    private readonly clock: Clock,
  ) {}
  async findByToken(token: string) {
    return structuredClone(
      this.state().invites.find((i) => i.token === token) ?? null,
    );
  }
  async findById(id: number) {
    return structuredClone(
      this.state().invites.find((i) => i.id === id) ?? null,
    );
  }
  async list(eventId: number) {
    return structuredClone(
      this.state()
        .invites.filter((i) => i.eventId === eventId)
        .sort(
          (a, b) =>
            b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id,
        ),
    );
  }
  async create(data: NewInvite) {
    if (this.state().invites.some((i) => i.token === data.token))
      throw ApiException.conflict("Приглашение уже существует");
    const invite: EventInvite = {
      ...data,
      id: ++this.state().inviteSequence,
      usedCount: 0,
      revokedAt: null,
      createdAt: this.clock.now(),
    };
    this.state().invites.push(structuredClone(invite));
    return structuredClone(invite);
  }
  async update(
    id: number,
    changes: Pick<EventInvite, "usedCount" | "revokedAt">,
  ) {
    const invite = this.state().invites.find((i) => i.id === id);
    if (!invite) throw ApiException.notFound("Приглашение не найдено");
    Object.assign(invite, changes);
    return structuredClone(invite);
  }
}

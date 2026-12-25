import { EntityManager } from "typeorm";
import { EventInvite } from "./event-invite.entity";
import { InvitesRepository, NewInvite } from "./invites.repository";

/** Хранит приглашения через менеджер текущей транзакции; изменения сериализует блокировка мероприятия. */
export class TypeOrmInvitesRepository implements InvitesRepository {
  constructor(private readonly manager: EntityManager) {}
  findByToken(token: string) {
    return this.manager.findOneBy(EventInvite, { token });
  }
  findById(id: number) {
    return this.manager.findOneBy(EventInvite, { id });
  }
  list(eventId: number) {
    return this.manager.find(EventInvite, {
      where: { eventId },
      order: { createdAt: "DESC", id: "DESC" },
    });
  }
  create(data: NewInvite) {
    return this.manager.save(
      EventInvite,
      this.manager.create(EventInvite, {
        ...data,
        usedCount: 0,
        revokedAt: null,
      }),
    );
  }
  async update(
    id: number,
    changes: Pick<EventInvite, "usedCount" | "revokedAt">,
  ) {
    await this.manager.update(EventInvite, { id }, changes);
    return this.manager.findOneByOrFail(EventInvite, { id });
  }
}

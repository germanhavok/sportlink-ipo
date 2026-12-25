import { ApiException } from "../common/api-exception";
import { Clock } from "../common/clock";
import { UserSportInterest } from "../profiles/user-sport-interest.entity";
import { Page, pageOffset } from "../common/pagination";
import { EventParticipation } from "../participations/event-participation.entity";
import { ParticipationStatus } from "../participations/participation-status.enum";
import {
  ParticipantProfile,
  NewParticipation,
  ParticipationFilter,
  ParticipationValues,
  ParticipationsRepository,
  PublicParticipant,
} from "../participations/participations.repository";

export interface ParticipationStore {
  participations: EventParticipation[];
  participationSequence: number;
  users?: { id: number; name: string }[];
  sports?: { id: number; isAdminDefined: boolean }[];
  userSportInterests?: UserSportInterest[];
  events?: { id: number; startsAt: Date; endsAt: Date | null }[];
}

/** Повторяет уникальность, подсчёт и пагинацию участий без SQL; состояние берёт заново после отката. */
export class InMemoryParticipationsRepository implements ParticipationsRepository {
  constructor(
    private readonly state: () => ParticipationStore,
    private readonly clock: Clock,
  ) {}

  async findById(id: number): Promise<EventParticipation | null> {
    const found = this.state().participations.find((item) => item.id === id);
    return found ? structuredClone(found) : null;
  }

  async findByEventAndUser(
    eventId: number,
    userId: number,
  ): Promise<EventParticipation | null> {
    const found = this.state().participations.find(
      (item) => item.eventId === eventId && item.userId === userId,
    );
    return found ? structuredClone(found) : null;
  }

  /** Возвращает независимые копии записей в порядке TypeORM-реализации. */
  async list(filter: ParticipationFilter): Promise<Page<EventParticipation>> {
    const items = this.state()
      .participations.filter(
        (item) =>
          filter.eventId === undefined || item.eventId === filter.eventId,
      )
      .filter(
        (item) => filter.userId === undefined || item.userId === filter.userId,
      )
      .filter(
        (item) => filter.status === undefined || item.status === filter.status,
      )
      .filter((item) => {
        if (!filter.scope) return true;
        const event = this.state().events?.find(
          (event) => event.id === item.eventId,
        );
        if (!event || !filter.now) return false;
        const past =
          (event.endsAt ?? new Date(event.startsAt.getTime() + 3600000)) <=
          filter.now;
        return filter.scope === "past" ? past : !past;
      })
      .sort((a, b) => b.id - a.id);
    const offset = pageOffset(filter);
    return {
      items: structuredClone(items.slice(offset, offset + filter.limit)),
      total: items.length,
    };
  }

  async listConfirmed(eventId: number): Promise<PublicParticipant[]> {
    return this.state()
      .participations.filter(
        (p) =>
          p.eventId === eventId && p.status === ParticipationStatus.Confirmed,
      )
      .sort((a, b) => a.id - b.id)
      .map((p) => {
        const user = this.state().users?.find((u) => u.id === p.userId);
        if (!user) throw ApiException.notFound("Участник не найден");
        return {
          id: user.id,
          name: user.name,
          teamId: p.teamId,
          roleSlotId: p.roleSlotId,
        };
      });
  }

  /** Повторяет батч имён и профилей, не раскрывая интересы к своим вариантам спорта. */
  async participantProfiles(
    userIds: number[],
    sportId: number,
  ): Promise<ParticipantProfile[]> {
    const state = this.state();
    const official = state.sports?.some(
      (s) => s.id === sportId && s.isAdminDefined,
    );
    const ids = new Set(userIds);
    return (state.users ?? [])
      .filter((u) => ids.has(u.id))
      .map((u) => {
        const interest = official
          ? state.userSportInterests?.find(
              (i) => i.userId === u.id && i.sportId === sportId,
            )
          : undefined;
        return {
          id: u.id,
          name: u.name,
          level: interest?.level ?? null,
          roleCodes: [...(interest?.roleCodes ?? [])],
        };
      });
  }

  /** Возвращает независимую копию очереди в том же порядке, что и PostgreSQL. */
  async listWaitlisted(eventId: number): Promise<EventParticipation[]> {
    return structuredClone(
      this.state()
        .participations.filter(
          (p) =>
            p.eventId === eventId && p.status === ParticipationStatus.Waitlisted,
        )
        .sort(
          (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id,
        ),
    );
  }

  async countConfirmed(eventId: number): Promise<number> {
    return this.state().participations.filter(
      (item) =>
        item.eventId === eventId &&
        item.status === ParticipationStatus.Confirmed,
    ).length;
  }

  /** Создаёт отдельную копию участия и отклоняет повторную пару eventId/userId. */
  async create(data: NewParticipation): Promise<EventParticipation> {
    if (
      this.state().participations.some(
        (item) => item.eventId === data.eventId && item.userId === data.userId,
      )
    )
      throw ApiException.conflict("Запись на мероприятие уже существует");
    const record = Object.assign(
      new EventParticipation(),
      structuredClone(data),
      {
        id: ++this.state().participationSequence,
        createdAt: this.clock.now(),
        updatedAt: this.clock.now(),
      },
    );
    this.state().participations.push(record);
    return structuredClone(record);
  }

  /** Сохраняет правку и время изменения, не раскрывая ссылку на хранимый объект. */
  async update(
    id: number,
    changes: Partial<ParticipationValues> & { createdAt?: Date },
  ): Promise<EventParticipation> {
    const record = this.state().participations.find((item) => item.id === id);
    if (!record) throw ApiException.notFound("Запись не найдена");
    const defined = Object.fromEntries(
      Object.entries(changes).filter(([, value]) => value !== undefined),
    );
    Object.assign(record, structuredClone(defined), {
      updatedAt: this.clock.now(),
    });
    return structuredClone(record);
  }
}

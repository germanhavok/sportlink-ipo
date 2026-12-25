import { HttpStatus } from "@nestjs/common";
import { ApiException } from "../common/api-exception";
import { ParticipationStatus } from "../participations/participation-status.enum";
import { SportInterestView } from "../profiles/profiles.repository";
import { WeeklyTimeRange } from "../profiles/weekly-time-ranges";
import { UserRole } from "../users/user-role.enum";
import {
  applyPublicProfileChanges,
  emptyPublicProfile,
  FeaturedPersonRecord,
  PublicProfileChanges,
  PublicProfileEvent,
  PublicProfileHistory,
  PublicProfileRecord,
  PublicProfilesRepository,
  scoreFeaturedPerson,
} from "./public-profiles.repository";
import { FeaturedStatus } from "./user-public-profile.entity";

export interface PublicProfilesMemoryUser {
  id: number;
  name: string;
  role: UserRole;
  interests: SportInterestView[];
  preferredTimeRanges: WeeklyTimeRange[];
}

export interface PublicProfilesMemoryEvent extends PublicProfileEvent {
  status: "published" | "draft" | "cancelled";
  organizerUserId: number;
}

export interface PublicProfilesMemoryState {
  users: PublicProfilesMemoryUser[];
  profiles: PublicProfileRecord[];
  photos: Map<number, { data: Buffer; mime: string }>;
  events: PublicProfilesMemoryEvent[];
  participations: {
    userId: number;
    eventId: number;
    status: ParticipationStatus;
  }[];
  notifications: {
    userId: number;
    status: FeaturedStatus.Approved | FeaturedStatus.Hidden;
    reason: string | null;
  }[];
}

/** Повторяет правила публикации и подбора в изолированном состоянии без внешних ресурсов. */
export class InMemoryPublicProfilesRepository implements PublicProfilesRepository {
  constructor(
    readonly state: PublicProfilesMemoryState,
    private readonly random: () => number = Math.random,
  ) {}

  /** Возвращает профиль участника или непубличные значения до первого сохранения. */
  async find(userId: number): Promise<PublicProfileRecord | null> {
    const user = this.state.users.find(
      (item) => item.id === userId && item.role === UserRole.User,
    );
    if (!user) return null;
    const profile = this.state.profiles.find((item) => item.userId === userId);
    return profile
      ? structuredClone({ ...profile, name: user.name })
      : emptyPublicProfile(userId, user.name);
  }

  /** Проверяет участие владельца до изменения профиля и сохраняет отдельную копию фотографии. */
  async update(
    userId: number,
    changes: PublicProfileChanges,
    now: Date,
  ): Promise<PublicProfileRecord> {
    const current = await this.find(userId);
    if (!current) throw ApiException.notFound("Пользователь не найден");
    if (
      changes.photo &&
      !this.pastEvents(userId, now).some(
        (event) => event.id === changes.photo?.eventId,
      )
    ) {
      throw new ApiException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        "Фотография должна относиться к прошедшей встрече с вашим подтверждённым участием",
      );
    }
    const next = applyPublicProfileChanges(current, changes, now);
    this.state.profiles = this.state.profiles.filter(
      (item) => item.userId !== userId,
    );
    this.state.profiles.push(structuredClone(next));
    if (changes.photo !== undefined) {
      if (changes.photo === null) this.state.photos.delete(userId);
      else {
        this.state.photos.set(userId, {
          data: Buffer.from(changes.photo.data),
          mime: changes.photo.mime,
        });
      }
    }
    return structuredClone(next);
  }

  /** Возвращает байты только при актуальном согласии владельца на публичный профиль. */
  async findPublicPhoto(
    userId: number,
  ): Promise<{ data: Buffer; mime: string } | null> {
    const profile = await this.find(userId);
    const photo = this.state.photos.get(userId);
    return profile?.isPublic && photo
      ? { data: Buffer.from(photo.data), mime: photo.mime }
      : null;
  }

  /** Отбирает подтверждённые опубликованные встречи и раскрывает будущие по отдельному согласию. */
  async history(
    userId: number,
    showUpcoming: boolean,
    now: Date,
  ): Promise<PublicProfileHistory> {
    const past = this.pastEvents(userId, now).sort(
      (a, b) => eventEnd(b) - eventEnd(a) || b.id - a.id,
    );
    const upcoming = showUpcoming
      ? this.confirmedEvents(userId)
          .filter((event) => Date.parse(event.startsAt) >= now.getTime())
          .sort(
            (a, b) =>
              Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.id - b.id,
          )
      : [];
    return {
      interests: structuredClone(
        this.state.users.find((user) => user.id === userId)?.interests ?? [],
      ),
      pastEventsCount: past.length,
      recentEvents: past.slice(0, 5).map(publicEvent),
      upcomingEvents: upcoming.slice(0, 5).map(publicEvent),
    };
  }

  /** Перемешивает допустимые карточки гостю, а участнику сортирует весь пул по совпадениям. */
  async featured(
    viewerId: number | undefined,
    limit: number,
    now: Date,
  ): Promise<FeaturedPersonRecord[]> {
    const viewer = this.state.users.find((user) => user.id === viewerId);
    const viewerPast = viewer ? this.pastEvents(viewer.id, now) : [];
    const people: FeaturedPersonRecord[] = [];
    for (const profile of this.state.profiles) {
      const user = this.state.users.find(
        (item) => item.id === profile.userId && item.role === UserRole.User,
      );
      if (
        !user ||
        user.id === viewerId ||
        !profile.isPublic ||
        !profile.featuredOptIn ||
        profile.featuredStatus !== FeaturedStatus.Approved
      ) {
        continue;
      }
      const past = this.pastEvents(user.id, now);
      const sharedInterests = user.interests.flatMap((interest) =>
        (viewer?.interests ?? [])
          .filter((other) => other.sport.id === interest.sport.id)
          .map((other) => ({ interest, other })),
      );
      people.push({
        profile: structuredClone({ ...profile, name: user.name }),
        interests: structuredClone(user.interests),
        pastEventsCount: past.length,
        commonSport: sharedInterests.length > 0,
        sameLevel: sharedInterests.some(
          ({ interest, other }) =>
            interest.level !== null && interest.level === other.level,
        ),
        convenientTime: user.preferredTimeRanges.some((range) =>
          (viewer?.preferredTimeRanges ?? []).some(
            (other) => range.from < other.to && other.from < range.to,
          ),
        ),
        sharedMeetingOrOrganizer:
          past.some(
            (event) =>
              event.organizerUserId === viewerId ||
              viewerPast.some(
                (other) =>
                  event.id === other.id ||
                  event.organizerUserId === other.organizerUserId,
              ),
          ) || viewerPast.some((event) => event.organizerUserId === user.id),
      });
    }
    if (viewerId === undefined) {
      for (let index = people.length - 1; index > 0; index -= 1) {
        const other = Math.floor(this.random() * (index + 1));
        [people[index], people[other]] = [people[other], people[index]];
      }
    } else {
      people.sort(
        (a, b) =>
          scoreFeaturedPerson(b).score - scoreFeaturedPerson(a).score ||
          a.profile.userId - b.profile.userId,
      );
    }
    return people.slice(0, limit);
  }

  /** Возвращает страницу очереди с общим количеством до ограничения выдачи. */
  async list(
    status: FeaturedStatus,
    page: number,
    limit: number,
  ): Promise<{ items: PublicProfileRecord[]; total: number }> {
    const matching = this.state.profiles
      .filter((profile) => profile.featuredStatus === status)
      .sort(
        (a, b) =>
          (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0) ||
          a.userId - b.userId,
      );
    return {
      items: structuredClone(matching.slice((page - 1) * limit, page * limit)),
      total: matching.length,
    };
  }

  /** Сохраняет решение при действующем согласии и уведомляет владельца только об изменении. */
  async moderate(
    userId: number,
    status: FeaturedStatus.Approved | FeaturedStatus.Hidden,
    reason: string | null,
    now: Date,
  ): Promise<PublicProfileRecord> {
    const current = await this.find(userId);
    if (!current) throw ApiException.notFound("Пользователь не найден");
    if (!current.featuredOptIn) {
      throw ApiException.conflict(
        "Участник не дал согласие на размещение карточки",
      );
    }
    if (status === FeaturedStatus.Hidden && !reason?.trim()) {
      throw ApiException.badRequest("Укажите причину скрытия");
    }
    const next = {
      ...current,
      featuredStatus: status,
      moderationReason: status === FeaturedStatus.Hidden ? reason : null,
      updatedAt: now,
    };
    this.state.profiles = this.state.profiles.filter(
      (item) => item.userId !== userId,
    );
    this.state.profiles.push(structuredClone(next));
    if (
      current.featuredStatus !== status ||
      current.moderationReason !== next.moderationReason
    ) {
      this.state.notifications.push({
        userId,
        status,
        reason: next.moderationReason,
      });
    }
    return structuredClone(next);
  }

  private confirmedEvents(userId: number): PublicProfilesMemoryEvent[] {
    const ids = new Set(
      this.state.participations
        .filter(
          (participation) =>
            participation.userId === userId &&
            participation.status === ParticipationStatus.Confirmed,
        )
        .map((participation) => participation.eventId),
    );
    return this.state.events.filter(
      (event) => ids.has(event.id) && event.status === "published",
    );
  }

  private pastEvents(userId: number, now: Date): PublicProfilesMemoryEvent[] {
    return this.confirmedEvents(userId).filter(
      (event) => eventEnd(event) < now.getTime(),
    );
  }
}

function eventEnd(event: PublicProfileEvent): number {
  return Date.parse(event.endsAt ?? event.startsAt);
}

function publicEvent(event: PublicProfilesMemoryEvent): PublicProfileEvent {
  return structuredClone({
    id: event.id,
    title: event.title,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    sport: event.sport,
  });
}

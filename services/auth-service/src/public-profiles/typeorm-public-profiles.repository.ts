import { HttpStatus } from "@nestjs/common";
import { EntityManager } from "typeorm";
import { ApiException } from "../common/api-exception";
import { NotificationType } from "../notifications/notification.entity";
import { notificationText } from "../notifications/notification-texts";
import { TypeOrmNotificationsRepository } from "../notifications/typeorm-notifications.repository";
import { TypeOrmProfilesRepository } from "../profiles/typeorm-profiles.repository";
import { SportInterestView } from "../profiles/profiles.repository";
import { User } from "../users/user.entity";
import {
  applyPublicProfileChanges,
  emptyPublicProfile,
  FeaturedPersonRecord,
  PublicProfileChanges,
  PublicProfileEvent,
  PublicProfileHistory,
  PublicProfileRecord,
  PublicProfilesRepository,
} from "./public-profiles.repository";
import {
  FeaturedStatus,
  UserPublicProfile,
} from "./user-public-profile.entity";

const COLUMNS = `p.user_id, u.name, p.is_public, p.featured_opt_in, p.show_upcoming,
  p.bio, p.quote, p.photo_mime, p.photo_event_id, p.featured_status, p.moderation_reason, p.updated_at`;
const PAST_EVENT = `e.status = 'published' AND COALESCE(e.ends_at, e.starts_at) < $2`;

interface ProfileRow {
  user_id: number | null;
  owner_id?: number;
  name: string;
  is_public: boolean;
  featured_opt_in: boolean;
  show_upcoming: boolean;
  bio: string;
  quote: string;
  photo_mime: string | null;
  photo_event_id: number | null;
  featured_status: FeaturedStatus;
  moderation_reason: string | null;
  updated_at: Date | string | null;
}

interface FeaturedRow extends ProfileRow {
  interests: SportInterestView[];
  past_count: number;
  common_sport: boolean;
  same_level: boolean;
  convenient_time: boolean;
  shared_history: boolean;
}

interface EventRow {
  id: number;
  title: string;
  starts_at: Date | string;
  ends_at: Date | string | null;
  sport_id: number;
  sport_name: string;
}

/** Читает метаданные без bytea и сериализует изменения одного владельца блокировкой users. */
export class TypeOrmPublicProfilesRepository implements PublicProfilesRepository {
  constructor(private readonly manager: EntityManager) {}

  async find(userId: number): Promise<PublicProfileRecord | null> {
    const rows = await this.manager.query<ProfileRow[]>(
      `SELECT ${COLUMNS}, u.id AS owner_id FROM users u LEFT JOIN user_public_profiles p ON p.user_id = u.id WHERE u.id = $1 AND u.role = 'user'`,
      [userId],
    );
    const row = rows[0];
    return row
      ? row.user_id === null
        ? emptyPublicProfile(Number(row.owner_id), row.name)
        : fromRow(row)
      : null;
  }

  /** Проверяет подтверждённую прошедшую встречу и сохраняет контент под той же блокировкой владельца. */
  async update(
    userId: number,
    changes: PublicProfileChanges,
    now: Date,
  ): Promise<PublicProfileRecord> {
    return this.manager.transaction(async (manager) => {
      await lockOwner(manager, userId);
      const repository = new TypeOrmPublicProfilesRepository(manager);
      const current = await repository.find(userId);
      if (!current) throw ApiException.notFound("Пользователь не найден");
      if (changes.photo) {
        const eligible = await manager.query(
          `SELECT ep.id FROM event_participations ep JOIN events e ON e.id = ep.event_id WHERE ep.user_id = $1 AND ep.event_id = $3 AND ep.status = 'confirmed' AND ${PAST_EVENT} FOR SHARE OF ep, e`,
          [userId, now, changes.photo.eventId],
        );
        if (eligible.length === 0)
          throw new ApiException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            "Фотография должна относиться к прошедшей встрече с вашим подтверждённым участием",
          );
      }
      const next = applyPublicProfileChanges(current, changes, now);
      const entity = toEntity(next);
      if (changes.photo !== undefined)
        entity.photo = changes.photo?.data ?? null;
      await manager.getRepository(UserPublicProfile).save(entity);
      return next;
    });
  }

  /** Загружает bytea отдельным запросом с проверкой актуальной публичности. */
  async findPublicPhoto(
    userId: number,
  ): Promise<{ data: Buffer; mime: string } | null> {
    const rows = await this.manager.query(
      `SELECT p.photo, p.photo_mime FROM user_public_profiles p JOIN users u ON u.id = p.user_id WHERE p.user_id = $1 AND p.is_public = true AND p.photo IS NOT NULL AND u.role = 'user'`,
      [userId],
    );
    return rows[0] ? { data: rows[0].photo, mime: rows[0].photo_mime } : null;
  }

  /** Читает только опубликованные подтверждённые встречи, будущие — по отдельному согласию. */
  async history(
    userId: number,
    showUpcoming: boolean,
    now: Date,
  ): Promise<PublicProfileHistory> {
    const interests = await new TypeOrmProfilesRepository(
      this.manager,
    ).listInterests(userId);
    const counts = await this.manager.query(
      `SELECT count(*)::int AS count FROM event_participations ep JOIN events e ON e.id = ep.event_id WHERE ep.user_id = $1 AND ep.status = 'confirmed' AND ${PAST_EVENT}`,
      [userId, now],
    );
    const eventFields = `e.id, e.title, e.starts_at, e.ends_at, s.id AS sport_id, s.name AS sport_name`;
    const past = await this.manager.query(
      `SELECT ${eventFields} FROM event_participations ep JOIN events e ON e.id = ep.event_id JOIN sports s ON s.id = e.sport_id WHERE ep.user_id = $1 AND ep.status = 'confirmed' AND ${PAST_EVENT} ORDER BY COALESCE(e.ends_at, e.starts_at) DESC, e.id DESC LIMIT 5`,
      [userId, now],
    );
    const upcoming = showUpcoming
      ? await this.manager.query(
          `SELECT ${eventFields} FROM event_participations ep JOIN events e ON e.id = ep.event_id JOIN sports s ON s.id = e.sport_id WHERE ep.user_id = $1 AND ep.status = 'confirmed' AND e.status = 'published' AND e.starts_at >= $2 ORDER BY e.starts_at, e.id LIMIT 5`,
          [userId, now],
        )
      : [];
    return {
      interests,
      pastEventsCount: Number(counts[0].count),
      recentEvents: past.map(eventFromRow),
      upcomingEvents: upcoming.map(eventFromRow),
    };
  }

  /** Сортирует весь допустимый пул по тем же четырём признакам, что и сервис, до применения LIMIT. */
  async featured(
    viewerId: number | undefined,
    limit: number,
    now: Date,
  ): Promise<FeaturedPersonRecord[]> {
    const rows = await this.manager.query<FeaturedRow[]>(
      `
      SELECT c.* FROM (
        SELECT ${COLUMNS},
          COALESCE((SELECT jsonb_agg(jsonb_build_object('sport', jsonb_build_object('id', s.id, 'name', s.name), 'level', i.level, 'roleCodes', i.role_codes) ORDER BY s.name) FROM user_sport_interests i JOIN sports s ON s.id = i.sport_id WHERE i.user_id = p.user_id), '[]'::jsonb) AS interests,
          (SELECT count(*)::int FROM event_participations ep JOIN events e ON e.id = ep.event_id WHERE ep.user_id = p.user_id AND ep.status = 'confirmed' AND ${PAST_EVENT}) AS past_count,
          EXISTS (SELECT 1 FROM user_sport_interests a JOIN user_sport_interests b ON b.sport_id = a.sport_id WHERE a.user_id = p.user_id AND b.user_id = $1) AS common_sport,
          EXISTS (SELECT 1 FROM user_sport_interests a JOIN user_sport_interests b ON b.sport_id = a.sport_id AND b.level = a.level WHERE a.user_id = p.user_id AND b.user_id = $1 AND a.level IS NOT NULL) AS same_level,
          EXISTS (SELECT 1 FROM user_profiles a JOIN user_profiles b ON a.preferred_time_ranges && b.preferred_time_ranges WHERE a.user_id = p.user_id AND b.user_id = $1) AS convenient_time,
          (EXISTS (
            SELECT 1 FROM event_participations a JOIN events ea ON ea.id = a.event_id
            JOIN event_participations b ON b.user_id = $1 AND b.status = 'confirmed'
            JOIN events eb ON eb.id = b.event_id
            WHERE a.user_id = p.user_id AND a.status = 'confirmed'
              AND ea.status = 'published' AND eb.status = 'published'
              AND COALESCE(ea.ends_at, ea.starts_at) < $2 AND COALESCE(eb.ends_at, eb.starts_at) < $2
              AND (a.event_id = b.event_id OR ea.organizer_user_id = eb.organizer_user_id)
          ) OR EXISTS (
            SELECT 1 FROM event_participations a JOIN events e ON e.id = a.event_id
            WHERE a.status = 'confirmed' AND ${PAST_EVENT}
              AND ((a.user_id = p.user_id AND e.organizer_user_id = $1) OR (a.user_id = $1 AND e.organizer_user_id = p.user_id))
          )) AS shared_history
        FROM user_public_profiles p JOIN users u ON u.id = p.user_id
        WHERE p.is_public = true AND p.featured_opt_in = true AND p.featured_status = 'approved'
          AND u.role = 'user' AND ($1::int IS NULL OR p.user_id <> $1)
      ) c
      ORDER BY ${viewerId === undefined ? "random()" : "(CASE WHEN c.common_sport THEN 40 ELSE 0 END + CASE WHEN c.same_level THEN 25 ELSE 0 END + CASE WHEN c.convenient_time THEN 20 ELSE 0 END + CASE WHEN c.shared_history THEN 15 ELSE 0 END) DESC, c.user_id ASC"}
      LIMIT $3`,
      [viewerId ?? null, now, limit],
    );
    return rows.map((row) => ({
      profile: fromRow(row),
      interests: row.interests,
      pastEventsCount: Number(row.past_count),
      commonSport: row.common_sport,
      sameLevel: row.same_level,
      convenientTime: row.convenient_time,
      sharedMeetingOrOrganizer: row.shared_history,
    }));
  }

  async list(
    status: FeaturedStatus,
    page: number,
    limit: number,
  ): Promise<{ items: PublicProfileRecord[]; total: number }> {
    const counts = await this.manager.query(
      `SELECT count(*)::int AS count FROM user_public_profiles WHERE featured_status = $1`,
      [status],
    );
    const rows = await this.manager.query(
      `SELECT ${COLUMNS} FROM user_public_profiles p JOIN users u ON u.id = p.user_id WHERE p.featured_status = $1 ORDER BY p.updated_at DESC, p.user_id LIMIT $2 OFFSET $3`,
      [status, limit, (page - 1) * limit],
    );
    return { items: rows.map(fromRow), total: Number(counts[0].count) };
  }

  /** Сохраняет решение и личное уведомление атомарно через существующий репозиторий уведомлений. */
  async moderate(
    userId: number,
    status: FeaturedStatus.Approved | FeaturedStatus.Hidden,
    reason: string | null,
    now: Date,
  ): Promise<PublicProfileRecord> {
    return this.manager.transaction(async (manager) => {
      await lockOwner(manager, userId);
      const current = await new TypeOrmPublicProfilesRepository(manager).find(
        userId,
      );
      if (!current) throw ApiException.notFound("Пользователь не найден");
      if (!current.featuredOptIn)
        throw ApiException.conflict(
          "Участник не дал согласие на размещение карточки",
        );
      if (status === FeaturedStatus.Hidden && !reason?.trim())
        throw ApiException.badRequest("Укажите причину скрытия");
      const next = {
        ...current,
        featuredStatus: status,
        moderationReason: status === FeaturedStatus.Hidden ? reason : null,
        updatedAt: now,
      };
      await manager.getRepository(UserPublicProfile).save(toEntity(next));
      if (
        current.featuredStatus !== status ||
        current.moderationReason !== next.moderationReason
      ) {
        const type =
          status === FeaturedStatus.Approved
            ? NotificationType.PublicProfileApproved
            : NotificationType.PublicProfileHidden;
        await new TypeOrmNotificationsRepository(manager).createMany([
          {
            userId,
            type,
            ...notificationText(type, { eventTitle: "", reason }),
            link: "/profile",
            payload: null,
            createdAt: now,
          },
        ]);
      }
      return next;
    });
  }
}

async function lockOwner(
  manager: EntityManager,
  userId: number,
): Promise<void> {
  const owner = await manager
    .getRepository(User)
    .findOne({
      where: { id: userId },
      select: { id: true },
      lock: { mode: "pessimistic_write" },
    });
  if (!owner) throw ApiException.notFound("Пользователь не найден");
}

function toEntity(profile: PublicProfileRecord): UserPublicProfile {
  const { name, ...values } = profile;
  return Object.assign(new UserPublicProfile(), values);
}

function fromRow(row: ProfileRow): PublicProfileRecord {
  return {
    userId: Number(row.user_id),
    name: row.name,
    isPublic: row.is_public,
    featuredOptIn: row.featured_opt_in,
    showUpcoming: row.show_upcoming,
    bio: row.bio,
    quote: row.quote,
    photoMime: row.photo_mime,
    photoEventId:
      row.photo_event_id === null ? null : Number(row.photo_event_id),
    featuredStatus: row.featured_status,
    moderationReason: row.moderation_reason,
    updatedAt: row.updated_at === null ? null : new Date(row.updated_at),
  };
}

function eventFromRow(row: EventRow): PublicProfileEvent {
  return {
    id: Number(row.id),
    title: row.title,
    startsAt: new Date(row.starts_at).toISOString(),
    endsAt: row.ends_at === null ? null : new Date(row.ends_at).toISOString(),
    sport: { id: Number(row.sport_id), name: row.sport_name },
  };
}

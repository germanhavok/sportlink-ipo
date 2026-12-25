import { Inject, Injectable, HttpStatus } from "@nestjs/common";
import { ApiException } from "../common/api-exception";
import { CLOCK, Clock } from "../common/clock";
import { toPageRequest } from "../common/pagination";
import {
  AdminPublicProfilesDto,
  AdminPublicProfilesQueryDto,
  FeaturedPeopleDto,
  MyPublicProfileDto,
  PublicProfileDto,
  UpdatePublicProfileDto,
} from "./public-profiles.dto";
import {
  PUBLIC_PROFILES_REPOSITORY,
  PublicProfileRecord,
  PublicProfilesRepository,
  scoreFeaturedPerson,
} from "./public-profiles.repository";
import { FeaturedStatus } from "./user-public-profile.entity";

export const MAX_PUBLIC_PHOTO_BYTES = 1024 * 1024;
export interface PublicProfileUpload {
  buffer: Buffer;
  mimetype: string;
}

/** Управляет публикацией, проверяет фотографию и ограничивает публичные ответы. */
@Injectable()
export class PublicProfilesService {
  constructor(
    @Inject(PUBLIC_PROFILES_REPOSITORY)
    private readonly profiles: PublicProfilesRepository,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** Возвращает владельцу настройки с безопасными значениями по умолчанию. */
  async getMine(userId: number): Promise<MyPublicProfileDto> {
    const profile = await this.profiles.find(userId);
    if (!profile) throw ApiException.notFound("Пользователь не найден");
    return toMyPublicProfile(profile);
  }

  /** Сохраняет частичную правку и возвращает изменённый контент в очередь модерации. */
  async updateMine(
    userId: number,
    dto: UpdatePublicProfileDto,
  ): Promise<MyPublicProfileDto> {
    const keys = [
      "isPublic",
      "featuredOptIn",
      "showUpcoming",
      "bio",
      "quote",
    ] as const;
    if (!keys.some((key) => dto[key] !== undefined))
      throw ApiException.badRequest("Передайте хотя бы одно изменяемое поле");
    const changes = Object.fromEntries(
      keys
        .filter((key) => dto[key] !== undefined)
        .map((key) => [key, dto[key]]),
    );
    return toMyPublicProfile(
      await this.profiles.update(userId, changes, this.clock.now()),
    );
  }

  /** Проверяет размер, сигнатуру и тип фотографии; хранилище проверяет участие в той же транзакции. */
  async uploadPhoto(
    userId: number,
    eventId: number,
    file: PublicProfileUpload | undefined,
  ): Promise<MyPublicProfileDto> {
    if (!file || file.buffer.length === 0)
      throw new ApiException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        "Прикрепите фотографию",
      );
    if (file.buffer.length > MAX_PUBLIC_PHOTO_BYTES)
      throw new ApiException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        "Фотография должна быть не больше 1 МБ",
      );
    const data = file.buffer;
    const detected =
      data.length >= 8 &&
      data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? "image/png"
        : data.length >= 3 &&
            data[0] === 255 &&
            data[1] === 216 &&
            data[2] === 255
          ? "image/jpeg"
          : data.length >= 12 &&
              data.toString("ascii", 0, 4) === "RIFF" &&
              data.toString("ascii", 8, 12) === "WEBP"
            ? "image/webp"
            : null;
    if (!detected || detected !== file.mimetype)
      throw new ApiException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        "Допустимы фотографии WebP, JPEG и PNG с соответствующим MIME-типом",
      );
    return toMyPublicProfile(
      await this.profiles.update(
        userId,
        { photo: { data, mime: detected, eventId } },
        this.clock.now(),
      ),
    );
  }

  /** Удаляет фотографию и возвращает включённую карточку на повторную модерацию. */
  async deletePhoto(userId: number): Promise<MyPublicProfileDto> {
    return toMyPublicProfile(
      await this.profiles.update(userId, { photo: null }, this.clock.now()),
    );
  }

  /** Возвращает только разрешённую публичную историю; согласие на будущие встречи проверяется отдельно. */
  async getPublic(userId: number): Promise<PublicProfileDto> {
    const profile = await this.profiles.find(userId);
    if (!profile?.isPublic)
      throw ApiException.notFound("Публичный профиль не найден");
    const history = await this.profiles.history(
      userId,
      profile.showUpcoming,
      this.clock.now(),
    );
    return {
      ...toPublicCard(profile),
      ...history,
      upcomingEvents: profile.showUpcoming ? history.upcomingEvents : [],
    };
  }

  /** Читает байты только после проверки актуального согласия на публичность в запросе хранилища. */
  async photo(userId: number): Promise<{ data: Buffer; mime: string }> {
    const photo = await this.profiles.findPublicPhoto(userId);
    if (!photo) throw ApiException.notFound("Фотография не найдена");
    return photo;
  }

  /** Возвращает гостю случайную подборку, вошедшему — карточки по весам совпадений. */
  async featured(
    viewerId: number | undefined,
    limit = 3,
  ): Promise<FeaturedPeopleDto> {
    const people = await this.profiles.featured(
      viewerId,
      Math.min(10, Math.max(1, limit)),
      this.clock.now(),
    );
    return {
      items: people
        .filter(
          (person) =>
            person.profile.userId !== viewerId &&
            person.profile.isPublic &&
            person.profile.featuredOptIn &&
            person.profile.featuredStatus === FeaturedStatus.Approved,
        )
        .map((person) => ({
          ...toPublicCard(person.profile),
          interests: person.interests,
          pastEventsCount: person.pastEventsCount,
          ...(viewerId === undefined
            ? { score: null, reasons: [] }
            : scoreFeaturedPerson(person)),
        })),
    };
  }

  /** Возвращает модератору страницу профилей с настройками и причиной решения. */
  async list(
    query: AdminPublicProfilesQueryDto,
  ): Promise<AdminPublicProfilesDto> {
    const page = toPageRequest(query);
    const result = await this.profiles.list(
      (query.status ?? "pending") as FeaturedStatus,
      page.page,
      page.limit,
    );
    return {
      ...page,
      total: result.total,
      items: result.items.map(toMyPublicProfile),
    };
  }

  /** Сохраняет решение и уведомление владельцу одной транзакцией. */
  async moderate(
    userId: number,
    status: FeaturedStatus.Approved | FeaturedStatus.Hidden,
    reason: string | null = null,
  ): Promise<MyPublicProfileDto> {
    return toMyPublicProfile(
      await this.profiles.moderate(userId, status, reason, this.clock.now()),
    );
  }
}

/**
 * Адрес фото с версией по времени изменения профиля: новое фото получает новый адрес,
 * поэтому кеш картинок на сайте (next/image) и в браузере не показывает старое.
 */
function toPhotoUrl(userId: number, updatedAt: Date | null): string {
  const url = `/api/v1/public-profiles/${userId}/photo`;
  return updatedAt === null ? url : `${url}?v=${updatedAt.getTime()}`;
}

function toPublicCard(profile: PublicProfileRecord) {
  return {
    userId: profile.userId,
    name: profile.name,
    bio: profile.bio,
    quote: profile.quote,
    hasPhoto: profile.photoMime !== null,
    photoUrl:
      profile.photoMime === null
        ? null
        : toPhotoUrl(profile.userId, profile.updatedAt),
  };
}

/** Отделяет настройки владельца от внутренних полей хранения фотографии. */
export function toMyPublicProfile(
  profile: PublicProfileRecord,
): MyPublicProfileDto {
  return {
    ...toPublicCard(profile),
    isPublic: profile.isPublic,
    featuredOptIn: profile.featuredOptIn,
    showUpcoming: profile.showUpcoming,
    photoEventId: profile.photoEventId,
    featuredStatus: profile.featuredStatus,
    moderationReason: profile.moderationReason,
    updatedAt: profile.updatedAt?.toISOString() ?? null,
  };
}

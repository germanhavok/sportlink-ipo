import { SpecialGroupsService } from "../special-groups/special-groups.service";
import { Inject, Injectable } from "@nestjs/common";
import { ApiException } from "../common/api-exception";
import { VALIDATION_FAILED_MESSAGE } from "../common/validation";
import { CLOCK, Clock } from "../common/clock";
import {
  SPORTS_REPOSITORY,
  SportsRepository,
} from "../sports/sports.repository";
import {
  UpdateProfileDto,
  UpsertSportInterestDto,
} from "./dto/profile-input.dto";
import { ProfileDto, SportInterestDto } from "./dto/profile.dto";
import { computeProfileCompleteness } from "./profile-completeness";
import { DEFAULT_SEARCH_RADIUS_KM } from "./profile-enums";
import { PROFILES_REPOSITORY, ProfilesRepository } from "./profiles.repository";
import { normalizeRanges, validateRanges } from "./weekly-time-ranges";

/**
 * Пошаговый профиль участника: настройки подбора и интересы к видам спорта.
 */
@Injectable()
export class ProfilesService {
  constructor(
    @Inject(PROFILES_REPOSITORY) private readonly profiles: ProfilesRepository,
    @Inject(SPORTS_REPOSITORY) private readonly sports: SportsRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    private readonly specialGroups: SpecialGroupsService,
  ) {}

  /** Профиль с интересами; без сохранённого профиля — значения по умолчанию, без записи в БД. */
  async get(userId: number): Promise<ProfileDto> {
    const [profile, interests] = await Promise.all([
      this.profiles.findProfile(userId),
      this.profiles.listInterests(userId),
    ]);
    const searchRadiusKm = profile?.searchRadiusKm ?? null;
    const preferredTimeRanges = profile?.preferredTimeRanges ?? [];
    const onboardingCompletedAt = profile?.onboardingCompletedAt ?? null;
    return {
      isPublic: profile?.isPublic ?? false,
      preferredSpecialGroupIds: profile?.preferredSpecialGroupIds ?? [],
      searchRadiusKm: searchRadiusKm ?? DEFAULT_SEARCH_RADIUS_KM,
      preferredTimeRanges,
      eventReminder24hEnabled: profile?.eventReminder24hEnabled ?? true,
      eventReminder1hEnabled: profile?.eventReminder1hEnabled ?? true,
      onboardingCompleted: onboardingCompletedAt !== null,
      onboardingCompletedAt: onboardingCompletedAt?.toISOString() ?? null,
      interests,
      ...computeProfileCompleteness({
        searchRadiusKm,
        preferredTimeRanges,
        interests,
      }),
    };
  }

  /**
   * Частично обновляет профиль (upsert). Удобное время заменяется целиком
   * и сохраняется в каноническом виде.
   *
   * @throws ApiException 400, если не передано ни одного поля или диапазон времени некорректен
   */
  async update(userId: number, dto: UpdateProfileDto): Promise<ProfileDto> {
    if (
      dto.preferredSpecialGroupIds === undefined &&
      dto.isPublic === undefined &&
      dto.searchRadiusKm === undefined &&
      dto.preferredTimeRanges === undefined &&
      dto.onboardingCompleted === undefined &&
      dto.eventReminder24hEnabled === undefined &&
      dto.eventReminder1hEnabled === undefined
    ) {
      throw ApiException.badRequest("Передайте хотя бы одно изменяемое поле");
    }
    if (dto.preferredSpecialGroupIds !== undefined) {
      const existing = await this.profiles.findProfile(userId);
      await this.specialGroups.validatePreferredIds(
        dto.preferredSpecialGroupIds,
        existing?.preferredSpecialGroupIds ?? [],
      );
    }
    let preferredTimeRanges = dto.preferredTimeRanges;
    if (preferredTimeRanges !== undefined) {
      const errors = validateRanges(preferredTimeRanges);
      if (errors.length > 0) {
        throw ApiException.badRequest(VALIDATION_FAILED_MESSAGE, errors);
      }
      preferredTimeRanges = normalizeRanges(preferredTimeRanges);
    }
    await this.profiles.saveProfile(
      userId,
      {
        isPublic: dto.isPublic,
        preferredSpecialGroupIds: dto.preferredSpecialGroupIds,
        searchRadiusKm: dto.searchRadiusKm,
        preferredTimeRanges,
        onboardingCompleted: dto.onboardingCompleted,
        eventReminder24hEnabled: dto.eventReminder24hEnabled,
        eventReminder1hEnabled: dto.eventReminder1hEnabled,
      },
      this.clock.now(),
    );
    return this.get(userId);
  }

  /**
   * Добавляет вид спорта в интересы или меняет уровень и роли по нему.
   * Интересы — только виды справочника (`isAdminDefined`).
   *
   * @throws ApiException 404, если вида спорта нет
   * @throws ApiException 400, если это свой вариант пользователя
   */
  async upsertSport(
    userId: number,
    sportId: number,
    dto: UpsertSportInterestDto,
  ): Promise<SportInterestDto> {
    const sport = await this.sports.findById(sportId);
    if (!sport) {
      throw ApiException.notFound("Вид спорта не найден");
    }
    if (!sport.isAdminDefined) {
      throw ApiException.badRequest(
        "В интересы можно добавить только вид спорта из справочника",
      );
    }
    await this.profiles.saveInterest(userId, sportId, {
      level: dto.level,
      roleCodes: dto.roleCodes,
    });
    const interest = (await this.profiles.listInterests(userId)).find(
      (item) => item.sport.id === sportId,
    );
    if (!interest) {
      throw ApiException.notFound("Вид спорта не найден");
    }
    return interest;
  }

  /** Убирает вид спорта из интересов; если его там нет — ничего не меняется. */
  deleteSport(userId: number, sportId: number): Promise<void> {
    return this.profiles.deleteInterest(userId, sportId);
  }
}
